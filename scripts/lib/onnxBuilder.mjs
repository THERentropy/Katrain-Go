// Builds an ONNX graph (opset 13, NCHW, fixed board size) from ParsedKataGoModelV8.
// Mirrors the exact forward math of KataGoModelV8Tf in src/engine/katago/modelV8.ts:
//   - BN is folded into the preceding Conv: W'[oc] = W[oc] * mergedScale[oc], Conv bias = mergedBias
//   - gpool/value pooling use the fixed boardSize constants (as the TF.js impl does)
//   - Mish expanded to Softplus -> Tanh -> Mul (works on any opset >= 11)
// Outputs (all NCHW, raw logits; JS-side postprocessing is unchanged):
//   policy [N, P, S, S], policy_pass [N, P], value [N, 3],
//   score_value [N, 4], ownership [N, 1, S, S]

import {
  Writer,
  f32bytes,
  tensorProto,
  scalarFloatTensorProto,
  int64TensorProto,
  attributeProtoStr,
  attributeProtoInt,
  attributeProtoInts,
  attributeProtoTensor,
  nodeProto,
  valueInfoProto,
  graphProto,
  modelProto,
} from './pb.mjs';

function convWeightsToOihw(weights, kY, kX, inC, outC) {
  // File layout is [kY,kX,inC,outC] (NHWC filter order, same as tf.conv2d).
  // ONNX Conv wants [outC, inC, kY, kX].
  const out = new Float32Array(weights.length);
  for (let oc = 0; oc < outC; oc++) {
    for (let ic = 0; ic < inC; ic++) {
      for (let h = 0; h < kY; h++) {
        for (let x = 0; x < kX; x++) {
          out[((oc * inC + ic) * kY + h) * kX + x] = weights[((h * kX + x) * inC + ic) * outC + oc];
        }
      }
    }
  }
  return out;
}

// Weight tensor initializer name + raw bytes for a conv (BN folded in when provided).
export class OnnxBuilder {
  constructor(parsed, { boardSize = 19 } = {}) {
    this.parsed = parsed;
    this.boardSize = boardSize;
    this.nodes = [];
    this.initializers = [];
    this.constInitializers = new Map(); // name -> TensorProto bytes (reused)
    this.nodeIndex = 0;
    this.batchDim = -1; // dynamic batch
    this.counter = 0;
  }

  fresh(prefix) {
    return `${prefix}${this.counter++}`;
  }

  // ---- graph nodes ----

  addNode(opType, inputs, outputs, attributes = []) {
    this.nodes.push(nodeProto(opType, inputs, outputs, attributes));
    return outputs[0];
  }

  addInitializer(name, tensorBytes) {
    this.initializers.push(tensorBytes);
    return name;
  }

  floatTensor(name, dims, values) {
    return this.addInitializer(name, tensorProto(name, dims, f32bytes(values)));
  }

  scalar(name, value) {
    return this.addInitializer(name, scalarFloatTensorProto(name, value));
  }

  // register a named initializer once, reuse everywhere
  constScalar(name, value) {
    if (!this.constInitializers.has(name)) {
      this.constInitializers.set(name, scalarFloatTensorProto(name, value));
    }
    return name;
  }

  intsTensor(name, values) {
    return this.addInitializer(name, int64TensorProto(name, values));
  }

  // ---- layer primitives (all NCHW) ----

  conv(x, conv, bn, act, prefix = 'conv') {
    const kY = conv.kernelY;
    const kX = conv.kernelX;
    const inC = conv.inChannels;
    const outC = conv.outChannels;
    let W = convWeightsToOihw(conv.weights, kY, kX, inC, outC);
    let B = null;
    if (bn) {
      // fold merged scale into weights, merged bias becomes Conv bias
      for (let oc = 0; oc < outC; oc++) {
        const s = bn.mergedScale[oc];
        for (let i = oc * inC * kY * kX; i < (oc + 1) * inC * kY * kX; i++) W[i] *= s;
      }
      B = Array.from(bn.mergedBias);
    }
    const wName = this.fresh(`${prefix}_w`);
    this.floatTensor(wName, [outC, inC, kY, kX], W);
    const inputs = [x, wName];
    if (B) {
      const bName = this.fresh(`${prefix}_b`);
      this.floatTensor(bName, [outC], B);
      inputs.push(bName);
    }
    // KataGo uses symmetric same-padding: pad = floor(dilation*(k-1)/2)
    const padY = Math.floor(((kY - 1) * conv.dilationY) / 2);
    const padX = Math.floor(((kX - 1) * conv.dilationX) / 2);
    const pads = [padY, padX, padY, padX];
    const attrs = [
      attributeProtoInts('kernel_shape', [kY, kX]),
      attributeProtoInts('strides', [1, 1]),
      attributeProtoInts('dilations', [conv.dilationY, conv.dilationX]),
      attributeProtoInts('pads', pads),
    ];
    const out = this.addNode('Conv', inputs, [this.fresh(`${prefix}_out`)], attrs);
    // The activation following this conv (TF.js: bnAct(conv, bn, act)) must be
    // applied AFTER the folded BN — it was previously dropped, causing
    // residual blocks to blow up numerically.
    return act && act !== 'identity' ? this.addActivation(out, act, prefix) : out;
  }

  // BN without preceding conv (add scale*bias then activation)
  bn(x, bn, act, prefix = 'bn') {
    const name = this.fresh(prefix);
    return this.addActivation(x, act, name);
  }

  addActivation(x, act, prefix = 'act') {
    if (act === 'identity') return x;
    if (act === 'relu') return this.addNode('Relu', [x], [this.fresh(`${prefix}_r`)]);
    // mish = x * tanh(softplus(x)), with a NUMERICALLY STABLE softplus so the
    // graph is int8-quantizable:
    //   softplus(x) = relu(x) + log1p(exp(-|x|))
    // Naive log(1+exp(x)) produces Exp intermediates up to ~1e17 for large x,
    // which makes int8 PTQ calibration ranges useless. Here every intermediate
    // is bounded: exp(-|x|) in (0,1], log1p in (0,ln2], relu(x) >= 0.
    const absX = this.addNode('Abs', [x], [this.fresh(`${prefix}_abs`)]);
    // Neg is not int8-quantizable in TFLite (the 16x8 path rejects it and the
    // int8 path inserts float DEQUANTIZE/QUANTIZE bridges, which blocks NNAPI
    // NPU execution on-device). Mul(x, -1) is int8-native and identical.
    const negAbs = this.addNode('Mul', [absX, this.constScalar(`${prefix}_m1`, -1)], [this.fresh(`${prefix}_nabs`)]);
    const expNeg = this.addNode('Exp', [negAbs], [this.fresh(`${prefix}_e`)]);
    // log1p(e) = log(1+e); ONNX Runtime lacks Log1p at opset 13, and
    // 1+e is in (1,2] which stays int8-friendly.
    const one = this.constScalar(`${prefix}_one`, 1);
    const onePlus = this.addNode('Add', [one, expNeg], [this.fresh(`${prefix}_1p`)]);
    const log1p = this.addNode('Log', [onePlus], [this.fresh(`${prefix}_lp`)]);
    const reluX = this.addNode('Relu', [x], [this.fresh(`${prefix}_relu`)]);
    const sp = this.addNode('Add', [reluX, log1p], [this.fresh(`${prefix}_sp`)]);
    const th = this.addNode('Tanh', [sp], [this.fresh(`${prefix}_th`)]);
    return this.addNode('Mul', [x, th], [this.fresh(`${prefix}_m`)]);
  }

  // concat(mean, mean*factor, max) over H,W — used by gpool blocks
  poolRows(x, factor, prefix = 'gpool') {
    const mean = this.addNode('ReduceMean', [x], [this.fresh(`${prefix}_mean`)], [
      attributeProtoInts('axes', [2, 3]),
      attributeProtoInt('keepdims', 0),
    ]);
    const max = this.addNode('ReduceMax', [x], [this.fresh(`${prefix}_max`)], [
      attributeProtoInts('axes', [2, 3]),
      attributeProtoInt('keepdims', 0),
    ]);
    const f = this.constScalar(`${prefix}_factor`, factor);
    const meanF = this.addNode('Mul', [mean, f], [this.fresh(`${prefix}_mf`)]);
    return this.addNode('Concat', [mean, meanF, max], [this.fresh(`${prefix}_cat`)], [
      attributeProtoInt('axis', 1),
    ]);
  }

  // value-head pooling: concat(mean, mean*f1, mean*f2)
  poolRowsValue(x, f1, f2, prefix = 'vpool') {
    const mean = this.addNode('ReduceMean', [x], [this.fresh(`${prefix}_mean`)], [
      attributeProtoInts('axes', [2, 3]),
      attributeProtoInt('keepdims', 0),
    ]);
    const c1 = this.constScalar(`${prefix}_f1`, f1);
    const c2 = this.constScalar(`${prefix}_f2`, f2);
    const m1 = this.addNode('Mul', [mean, c1], [this.fresh(`${prefix}_m1`)]);
    const m2 = this.addNode('Mul', [mean, c2], [this.fresh(`${prefix}_m2`)]);
    return this.addNode('Concat', [mean, m1, m2], [this.fresh(`${prefix}_cat`)], [
      attributeProtoInt('axis', 1),
    ]);
  }

  // matmul with optional bias + activation — expressed as a 1x1 Conv2D so the
  // quantized tflite contains no FULLY_CONNECTED op. NNAPI rejects per-channel
  // quantized FC weights (TENSOR_QUANT8_SYMM_PER_CHANNEL not allowed on FC),
  // while CONV_2D accepts per-channel weights. Math is identical.
  matmul(x, mm, bias, act, prefix = 'mm') {
    const N = this.batchDim;
    const K = mm.inChannels;
    const O = mm.outChannels;
    const wName = this.fresh(`${prefix}_w`);
    // weight [K,O] -> conv [O,K,1,1] (transposed)
    const w2 = new Float32Array(O * K);
    for (let r = 0; r < O; r++) {
      for (let c = 0; c < K; c++) w2[r * K + c] = mm.weights[c * O + r];
    }
    this.floatTensor(wName, [O, K, 1, 1], w2);
    const rsIn = this.addNode('Reshape', [x, this.intsTensor(this.fresh(`${prefix}_rsx`), [N, K, 1, 1])], [this.fresh(`${prefix}_rsi`)]);
    const conv = this.addNode('Conv', [rsIn, wName], [this.fresh(`${prefix}_conv`)]);
    let y = this.addNode('Reshape', [conv, this.intsTensor(this.fresh(`${prefix}_rso`), [N, O])], [this.fresh(`${prefix}_mm`)]);
    if (bias) {
      const bName = this.fresh(`${prefix}_b`);
      this.floatTensor(bName, [bias.channels], bias.weights);
      y = this.addNode('Add', [y, bName], [this.fresh(`${prefix}_add`)]);
    }
    if (act && act !== 'identity') y = this.addActivation(y, act, prefix);
    return y;
  }

  // matmul whose result is broadcast-added to a [N,C,H,W] tensor (channel bias)
  // — same 1x1 Conv2D rewrite as matmul() above.
  matmulToSpatial(x4, x2, mm, prefix = 'mm2s') {
    const N = this.batchDim;
    const K = mm.inChannels;
    const C = mm.outChannels;
    const wName = this.fresh(`${prefix}_w`);
    const w2 = new Float32Array(C * K);
    for (let r = 0; r < C; r++) {
      for (let c = 0; c < K; c++) w2[r * K + c] = mm.weights[c * C + r];
    }
    this.floatTensor(wName, [C, K, 1, 1], w2);
    const rsIn = this.addNode('Reshape', [x2, this.intsTensor(this.fresh(`${prefix}_rsx`), [N, K, 1, 1])], [this.fresh(`${prefix}_rsi`)]);
    const conv = this.addNode('Conv', [rsIn, wName], [this.fresh(`${prefix}_conv`)]);
    return this.addNode('Add', [x4, conv], [this.fresh(`${prefix}_add`)]);
  }

  // ---- trunk ----

  buildTrunk(spatial, global) {
    const p = this.parsed;
    let trunk = this.conv(spatial, p.trunk.conv1, null, null, 'tconv1');
    trunk = this.matmulToSpatial(trunk, global, p.trunk.ginput, 'tginput');
    trunk = this.applyBlockStack(trunk, p.trunk.blocks, 't');
    return this.bnAct(trunk, p.trunk.tipBN, p.trunk.tipActivation, 'ttip');
  }

  bnAct(x, bn, act, prefix) {
    const scaleName = this.fresh(`${prefix}_s`);
    const biasName = this.fresh(`${prefix}_b`);
    this.floatTensor(scaleName, [bn.channels], bn.mergedScale);
    this.floatTensor(biasName, [bn.channels], bn.mergedBias);
    // [N,C,H,W] * [C] -> need [C,1,1]
    const unsqScale = this.addNode('Unsqueeze', [scaleName, this.intsTensor(this.fresh(`${prefix}_usx`), [1, 2])], [this.fresh(`${prefix}_us`)]);
    const unsqBias = this.addNode('Unsqueeze', [biasName, this.intsTensor(this.fresh(`${prefix}_ubx`), [1, 2])], [this.fresh(`${prefix}_ub`)]);
    const y = this.addNode('Mul', [x, unsqScale], [this.fresh(`${prefix}_mul`)]);
    const y2 = this.addNode('Add', [y, unsqBias], [this.fresh(`${prefix}_add`)]);
    return this.addActivation(y2, act, prefix);
  }

  applyBlockStack(x, blocks, prefix) {
    let cur = x;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const pre = `${prefix}b${i}`;
      if (b.kind === 'ordinary') {
        const a = this.bnAct(cur, b.preBN, b.preActivation, `${pre}_pre`);
        const b1 = this.conv(a, b.w1, b.midBN, b.midActivation, `${pre}_w1`);
        const d = this.conv(b1, b.w2, null, null, `${pre}_w2`);
        cur = this.addNode('Add', [cur, d], [this.fresh(`${pre}_res`)]);
      } else if (b.kind === 'gpool') {
        const a = this.bnAct(cur, b.preBN, b.preActivation, `${pre}_pre`);
        // w1a has NO bn: the gpool bias is added to its output before midBN (matches modelV8.ts)
        const regular = this.conv(a, b.w1a, null, null, `${pre}_w1a`);
        const gpoolOut = this.conv(a, b.w1b, b.gpoolBN, b.gpoolActivation, `${pre}_w1b`);
        const gcat = this.poolRows(gpoolOut, (this.boardSize - 14) * 0.1, `${pre}_gpool`);
        const reg = this.bnAct(
          this.matmulToSpatial(regular, gcat, b.w1r, `${pre}_w1r`),
          b.midBN,
          b.midActivation,
          `${pre}_mid`
        );
        const d = this.conv(reg, b.w2, null, null, `${pre}_w2`);
        cur = this.addNode('Add', [cur, d], [this.fresh(`${pre}_res`)]);
      } else {
        // nested_bottleneck
        const a = this.bnAct(cur, b.preBN, b.preActivation, `${pre}_pre`);
        let mid = this.conv(a, b.preConv, null, null, `${pre}_pc`);
        mid = this.applyBlockStack(mid, b.blocks, `${pre}_in`);
        const c = this.bnAct(mid, b.postBN, b.postActivation, `${pre}_post`);
        const d = this.conv(c, b.postConv, null, null, `${pre}_pc2`);
        cur = this.addNode('Add', [cur, d], [this.fresh(`${pre}_res`)]);
      }
    }
    return cur;
  }

  // ---- heads ----

  buildPolicy(trunk) {
    const p = this.parsed;
    const p1 = this.conv(trunk, p.policy.p1, null, null, 'p1');
    const g1 = this.conv(trunk, p.policy.g1, p.policy.g1BN, p.policy.g1Activation, 'g1');
    const gcat = this.poolRows(g1, (this.boardSize - 14) * 0.1, 'p_gpool');
    const p1b = this.matmulToSpatial(p1, gcat, p.policy.gpoolToBias, 'gpoolToBias');
    const p1c = this.bnAct(p1b, p.policy.p1BN, p.policy.p1Activation, 'p1bn');
    const policy = this.conv(p1c, p.policy.p2, null, null, 'p2');

    // pass head (v8..v14: single matmul; v15+: matmul + bias + act + matmul, matches forwardPolicyPass)
    let pass = this.matmul(gcat, p.policy.passMul, null, null, 'pass0');
    if (p.policy.passBias && p.policy.passActivation && p.policy.passMul2) {
      const bName = this.fresh('pass_b');
      this.floatTensor(bName, [p.policy.passBias.channels], p.policy.passBias.weights);
      const pass1 = this.addNode('Add', [pass, bName], [this.fresh('pass_bias')]);
      const pass2 = this.addActivation(pass1, p.policy.passActivation, 'pass_act');
      pass = this.matmul(pass2, p.policy.passMul2, null, null, 'pass2');
    }
    return { policy, policyPass: pass };
  }

  buildValue(trunk) {
    const p = this.parsed;
    const v1 = this.conv(trunk, p.value.v1, p.value.v1BN, p.value.v1Activation, 'v1');
    const vmean = this.poolRowsValue(
      v1,
      (this.boardSize - 14) * 0.1,
      (this.boardSize - 14) ** 2 * 0.01 - 0.1,
      'v_pool'
    );
    let v2 = this.matmul(vmean, p.value.v2, p.value.v2Bias, p.value.v2Activation, 'v2');
    const value = this.matmul(v2, p.value.v3, p.value.v3Bias, null, 'v3');
    // scoreValue: output ALL channels (v13+ may be >4). The trailing channels
    // (shortterm errors) are ignored by the JS postprocessing, which reads the
    // first 4. Deliberately NO Slice node here: onnx2tf's flatbuffer_direct
    // conversion mis-handles Slice during PTQ calibration ("Invalid begin and
    // size"), so the crop happens on the consumer side instead.
    const scoreValue = this.matmul(v2, p.value.sv3, p.value.sv3Bias, null, 'sv3');
    const ownership = this.conv(v1, p.value.ownership, null, null, 'own');
    return { value, scoreValue, ownership };
  }

  // ---- full graph ----

  build() {
    const p = this.parsed;
    const S = this.boardSize;
    const C = p.numInputChannels;
    const G = p.numInputGlobalChannels;
    const N = this.batchDim;
    const P = p.policyOutChannels;

    const spatial = 'spatial';
    const global = 'global';
    const trunk = this.buildTrunk(spatial, global);
    const { policy: policyRaw, policyPass: passRaw } = this.buildPolicy(trunk);
    const { value: valueRaw, scoreValue: scoreRaw, ownership: ownRaw } = this.buildValue(trunk);

    // rename graph-exit tensors to the declared output names
    const policy = this.addNode('Identity', [policyRaw], ['policy']);
    const policyPass = this.addNode('Identity', [passRaw], ['policy_pass']);
    const value = this.addNode('Identity', [valueRaw], ['value']);
    const scoreValue = this.addNode('Identity', [scoreRaw], ['score_value']);
    const ownership = this.addNode('Identity', [ownRaw], ['ownership']);

    const outputs = [
      valueInfoProto('policy', 1, [N, P, S, S]),
      valueInfoProto('policy_pass', 1, [N, P]),
      valueInfoProto('value', 1, [N, 3]),
      valueInfoProto('score_value', 1, [N, p.scoreValueChannels]),
      valueInfoProto('ownership', 1, [N, 1, S, S]),
    ];
    const inputs = [
      valueInfoProto(spatial, 1, [N, C, S, S]),
      valueInfoProto(global, 1, [N, G]),
    ];
    // include constants used via constScalar
    const allInitializers = [...this.constInitializers.values(), ...this.initializers];

    const graph = graphProto(
      `katago-${p.modelName}`,
      this.nodes,
      inputs,
      outputs,
      allInitializers
    );
    const model = modelProto(graph);

    return {
      bytes: model,
      info: {
        modelName: p.modelName,
        modelVersion: p.modelVersion,
        numBlocks: p.trunk.numBlocks,
        channels: p.trunk.trunkNumChannels,
        policyOutChannels: P,
        scoreValueChannels: p.scoreValueChannels,
        boardSize: S,
        inputChannels: C,
        globalChannels: G,
        nodeCount: this.nodes.length,
        initializerCount: allInitializers.length,
      },
    };
  }
}
