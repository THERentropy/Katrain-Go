// Verifies that a generated ONNX graph matches the app's TF.js forward math.
// Loads the same .bin.gz through both paths and compares every output tensor.
//
// Usage: node scripts/verify-onnx.mjs <model.bin.gz> [--board-size 19] [--onnx file.onnx]
//   --onnx  : verify this ONNX file instead of building one with our builder

import * as tf from '@tensorflow/tfjs';
import * as ort from 'onnxruntime-node';
import { readFileSync } from 'node:fs';
import { parseKataGoModelFile } from './lib/loadParsedModel.mjs';
import { OnnxBuilder } from './lib/onnxBuilder.mjs';
import { createKataGoModelV8Tf } from './src_bridge/modelV8Bridge.mjs';

function transposeNhwcToNchw(arr, N, H, W, C) {
  const out = new Float32Array(N * C * H * W);
  for (let n = 0; n < N; n++)
    for (let h = 0; h < H; h++)
      for (let w = 0; w < W; w++)
        for (let c = 0; c < C; c++) {
          out[((n * C + c) * H + h) * W + w] = arr[((n * H + h) * W + w) * C + c];
        }
  return out;
}

function transposeNchwToNhwc(arr, N, C, H, W) {
  const out = new Float32Array(N * H * W * C);
  for (let n = 0; n < N; n++)
    for (let c = 0; c < C; c++)
      for (let h = 0; h < H; h++)
        for (let w = 0; w < W; w++) {
          out[((n * H + h) * W + w) * C + c] = arr[((n * C + c) * H + h) * W + w];
        }
  return out;
}

function maxAbsDiff(a, b) {
  let max = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d > max) max = d;
  }
  return max;
}

const args = process.argv.slice(2);
let boardSize = 19;
let modelPath = null;
let onnxPath = null;
let tolerance = 1e-3;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--board-size') boardSize = Number(args[++i]);
  else if (args[i] === '--onnx') onnxPath = args[++i];
  else if (args[i] === '--tol') tolerance = Number(args[++i]);
  else modelPath = args[i];
}
if (!modelPath) {
  console.error('Usage: node scripts/verify-onnx.mjs <model.bin.gz> [--board-size 19] [--onnx file.onnx] [--tol 1e-3]');
  process.exit(2);
}

const parsed = await parseKataGoModelFile(modelPath);
const bytes = onnxPath
  ? readFileSync(onnxPath)
  : new OnnxBuilder(parsed, { boardSize }).build().bytes;

const N = 1;
const C = parsed.numInputChannels;
const G = parsed.numInputGlobalChannels;
const S = boardSize;

// one random input, shared by both paths
const spatialNhwc = new Float32Array(N * S * S * C);
const globalArr = new Float32Array(N * G);
for (let i = 0; i < spatialNhwc.length; i++) spatialNhwc[i] = (Math.random() * 2 - 1) * 0.05;
for (let i = 0; i < globalArr.length; i++) globalArr[i] = Math.random() * 2 - 1;

// ---- TF.js reference forward (CPU backend) ----
await tf.ready();
const model = await createKataGoModelV8Tf(parsed);
const sTensor = tf.tensor4d(spatialNhwc, [N, S, S, C]);
const gTensor = tf.tensor2d(globalArr, [N, G]);
const ref = model.forward(sTensor, gTensor);
const refPolicy = await ref.policy.data();
const refPass = await ref.policyPass.data();
const refValue = await ref.value.data();
const refScore = await ref.scoreValue.data();
const refOwn = await ref.ownership.data();
sTensor.dispose();
gTensor.dispose();
model.dispose();

// ---- ONNX Runtime forward ----
const session = await ort.InferenceSession.create(bytes, { executionProviders: ['cpu'] });const spatialNchw = transposeNhwcToNchw(spatialNhwc, N, S, S, C);
const feeds = {
  spatial: new ort.Tensor('float32', spatialNchw, [N, C, S, S]),
  global: new ort.Tensor('float32', globalArr, [N, G]),
};
const result = await session.run(feeds);
console.error('ONNX outputs:', Object.keys(result).join(', '));
// Map ONNX output names by shape/order (names may be rewritten by onnxsim etc.)
const outKeys = Object.keys(result);
const byShape = (shapeMatch) => outKeys.find((k) => shapeMatch(result[k].dims ?? result[k].shape));
const is2d = (dims, cols) => dims.length === 2 && dims[1] === cols;
let keyPass = byShape((d) => is2d(d, 1));
if (keyPass === undefined) keyPass = outKeys.find((k) => k.includes('pass'));
const keyValue = byShape((d) => is2d(d, 3));
let keyScore = outKeys.find((k) => k.toLowerCase().includes('score'));
if (!keyScore) keyScore = byShape((d) => is2d(d, 4));
const spatialKeys = outKeys.filter((k) => k !== keyPass && k !== keyValue && k !== keyScore);
// policy and ownership are both [N,1,S,S]; declared output order puts policy first
const keyPolicy = spatialKeys[0];
const keyOwn = spatialKeys[1];
for (const [label, k] of [['policy', keyPolicy], ['policy_pass', keyPass], ['value', keyValue], ['score_value', keyScore], ['ownership', keyOwn]]) {
  if (!k) throw new Error(`ONNX output ${label} not found (have: ${outKeys.join(', ')})`);
}
const ortPolicy = result[keyPolicy].data;
const ortPass = result[keyPass].data;
const ortValue = result[keyValue].data;
const ortScore = result[keyScore].data.subarray(0, 4); // JS postprocessing uses the first 4 channels
const ortOwn = result[keyOwn].data;
// policy/ownership output channels (NCHW): [N, C, S, S]
const policyCh = Math.round(ortPolicy.length / (N * S * S));
const ownCh = Math.round(ortOwn.length / (N * S * S));
const ortPolicyNhwc = transposeNchwToNhwc(ortPolicy, N, policyCh, S, S);
const ortOwnNhwc = transposeNchwToNhwc(ortOwn, N, ownCh, S, S);

const checks = [
  ['policy', maxAbsDiff(refPolicy, ortPolicyNhwc)],
  ['policy_pass', maxAbsDiff(refPass, ortPass)],
  ['value', maxAbsDiff(refValue, ortValue)],
  ['score_value', maxAbsDiff(refScore, ortScore)],
  ['ownership', maxAbsDiff(refOwn, ortOwnNhwc)],
];

let ok = true;
for (const [name, diff] of checks) {
  const pass = diff < tolerance;
  if (!pass) ok = false;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name.padEnd(12)} maxAbsDiff = ${diff.toExponential(3)} (tol ${tolerance})`);
}

console.log(ok ? '\nONNX graph matches TF.js forward within tolerance.' : '\nMISMATCH detected!');
process.exit(ok ? 0 : 1);
