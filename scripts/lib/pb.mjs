// Minimal protobuf wire-format encoder, enough to serialize ONNX models by hand.
// All integer values we emit fit comfortably in 2^53, so plain Number math is fine.

export function encodeVarint(n) {
  if (n < 0) {
    // two's-complement 64-bit (e.g. dim_value=-1 for dynamic batch)
    const out = [];
    let v = BigInt.asUintN(64, BigInt(n));
    while (v >= 128n) {
      out.push(Number((v & 127n) | 128n));
      v >>= 7n;
    }
    out.push(Number(v));
    return out;
  }
  const out = [];
  let v = n;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
  return out;
}

export function concatBytes(parts) {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

export class Writer {
  constructor() {
    this.parts = [];
  }

  varint(field, value) {
    this.parts.push(Uint8Array.from(encodeVarint(field << 3)));
    this.parts.push(Uint8Array.from(encodeVarint(value)));
    return this;
  }

  // length-delimited payload (bytes or sub-message)
  bytes(field, data) {
    const d = data instanceof Uint8Array ? data : new Uint8Array(data);
    this.parts.push(Uint8Array.from(encodeVarint((field << 3) | 2)));
    this.parts.push(Uint8Array.from(encodeVarint(d.length)));
    this.parts.push(d);
    return this;
  }

  str(field, s) {
    return this.bytes(field, new TextEncoder().encode(s));
  }

  // packed repeated fixed-size (float32 or int64) — we only need the raw-bytes form,
  // so callers pass a pre-built Uint8Array.
  packed(field, bytes) {
    return this.bytes(field, bytes);
  }

  finish() {
    return concatBytes(this.parts);
  }
}

// ---------- typed helpers ----------

export function f32bytes(values) {
  const out = new Uint8Array(values.length * 4);
  new DataView(out.buffer).setFloat32(0, 0); // ensure little-endian assumptions below
  const dv = new DataView(out.buffer);
  for (let i = 0; i < values.length; i++) dv.setFloat32(i * 4, values[i], true);
  return out;
}

export function i64bytes(values) {
  const out = new Uint8Array(values.length * 8);
  const dv = new DataView(out.buffer);
  for (let i = 0; i < values.length; i++) dv.setBigInt64(i * 8, BigInt(values[i]), true);
  return out;
}

// ---------- ONNX message builders ----------

export function dimensionProto(dimValueOrParam) {
  const w = new Writer();
  if (typeof dimValueOrParam === 'number') {
    w.varint(1, dimValueOrParam);
  } else {
    w.str(2, dimValueOrParam);
  }
  return w.finish();
}

export function tensorShapeProto(dims) {
  const w = new Writer();
  for (const d of dims) w.bytes(1, dimensionProto(d));
  return w.finish();
}

export function tensorTypeProto(elemType, dims) {
  const w = new Writer();
  w.varint(1, elemType);
  if (dims) w.bytes(2, tensorShapeProto(dims));
  return w.finish();
}

export function typeProtoTensor(elemType, dims) {
  const w = new Writer();
  w.bytes(1, tensorTypeProto(elemType, dims));
  return w.finish();
}

export function valueInfoProto(name, elemType, dims) {
  const w = new Writer();
  w.str(1, name);
  w.bytes(2, typeProtoTensor(elemType, dims));
  return w.finish();
}

// dataType: 1 = FLOAT
// NOTE: TensorProto.name is field 8 (field 7 is int64_data).
export function tensorProto(name, dims, rawData /* Uint8Array little-endian */, dataType = 1) {
  const w = new Writer();
  for (const d of dims) w.varint(1, d);
  w.varint(2, dataType);
  w.str(8, name);
  w.bytes(9, rawData);
  return w.finish();
}

// scalar float initializer
export function scalarFloatTensorProto(name, value) {
  return tensorProto(name, [], f32bytes([value]));
}

// int64 tensor initializer (e.g. Slice starts/ends/axes, with int64 data_type=7)
export function int64TensorProto(name, values) {
  const w = new Writer();
  w.varint(1, values.length);
  w.varint(2, 7);
  w.str(8, name);
  w.bytes(9, i64bytes(values));
  return w.finish();
}

// ---------- NodeProto / AttributeProto ----------

export function attributeProtoStr(name, value) {
  const w = new Writer();
  w.str(1, name);
  w.varint(20, 3); // STRING
  w.bytes(4, new TextEncoder().encode(value));
  return w.finish();
}

export function attributeProtoInt(name, value) {
  const w = new Writer();
  w.str(1, name);
  w.varint(20, 2); // INT
  w.varint(3, value);
  return w.finish();
}

// packed repeated int64 (e.g. ONNX ints attributes) — values are varints, NOT fixed 8 bytes
export function attributeProtoInts(name, values) {
  const w = new Writer();
  w.str(1, name);
  w.varint(20, 7); // INTS
  const parts = [];
  for (const v of values) parts.push(Uint8Array.from(encodeVarint(v)));
  w.bytes(8, concatBytes(parts));
  return w.finish();
}

export function attributeProtoTensor(name, tensorBytes) {
  const w = new Writer();
  w.str(1, name);
  w.varint(20, 4); // TENSOR
  w.bytes(5, tensorBytes);
  return w.finish();
}

export function nodeProto(opType, inputs, outputs, attributes = []) {
  const w = new Writer();
  for (const i of inputs) w.str(1, i);
  for (const o of outputs) w.str(2, o);
  w.str(3, outputs[0] ?? '');
  w.str(4, opType);
  for (const a of attributes) w.bytes(5, a);
  return w.finish();
}

// GraphProto fields: node=1, name=2, initializer=5, input=11, output=12
export function graphProto(name, nodes, inputs, outputs, initializers) {
  const w = new Writer();
  for (const n of nodes) w.bytes(1, n);
  w.str(2, name);
  for (const init of initializers) w.bytes(5, init);
  for (const i of inputs) w.bytes(11, i);
  for (const o of outputs) w.bytes(12, o);
  return w.finish();
}

export function opsetIdProto(version) {
  const w = new Writer();
  w.str(1, ''); // default domain
  w.varint(2, version);
  return w.finish();
}

// ModelProto fields: ir_version=1, producer_name=2, producer_version=3,
// graph=7, opset_import=8
export function modelProto(graphBytes, producer = 'web-katrain-converter') {
  const w = new Writer();
  w.varint(1, 8); // ir_version
  w.str(2, producer);
  w.str(3, '1.0.0');
  w.bytes(7, graphBytes);
  w.bytes(8, opsetIdProto(13));
  return w.finish();
}
