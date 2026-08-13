// Minimal ModelProto to validate the hand-rolled protobuf encoder.
import { Writer } from '../scripts/lib/pb.mjs';

function dimensionProto(dimValueOrParam) {
  const w = new Writer();
  if (typeof dimValueOrParam === 'number') w.varint(1, dimValueOrParam);
  else w.str(2, dimValueOrParam);
  return w.finish();
}

function graphProto(name, nodes, inputs, outputs, initializers) {
  const w = new Writer();
  for (const n of nodes) w.bytes(1, n);
  w.str(2, name);
  for (const init of initializers) w.bytes(5, init);
  for (const i of inputs) w.bytes(11, i);
  for (const o of outputs) w.bytes(12, o);
  return w.finish();
}

function opsetIdProto(version) {
  const w = new Writer();
  w.str(1, '');
  w.varint(2, version);
  return w.finish();
}

function modelProto(graphBytes) {
  const w = new Writer();
  w.varint(1, 8);
  w.str(2, 't');
  w.str(3, '1');
  w.bytes(7, graphBytes);
  w.bytes(8, opsetIdProto(13));
  return w.finish();
}

function valueInfoProto(name) {
  const w = new Writer();
  w.str(1, name);
  return w.finish();
}

function nodeProto(opType, inputs, outputs) {
  const w = new Writer();
  for (const i of inputs) w.str(1, i);
  for (const o of outputs) w.str(2, o);
  w.str(3, outputs[0] ?? '');
  w.str(4, opType);
  return w.finish();
}

function attributeProtoInt(name, value) {
  const w = new Writer();
  w.str(1, name);
  w.varint(20, 2); // type = INT
  w.varint(3, value);
  return w.finish();
}

function attributeProtoInts(name, values) {
  const w = new Writer();
  w.str(1, name);
  w.varint(20, 7); // type = INTS
  w.packed(8, new Uint8Array(values.length * 8)); // dummy int64 bytes
  return w.finish();
}

function tensorProto(name, dims) {
  const w = new Writer();
  for (const d of dims) w.varint(1, d);
  w.varint(2, 1); // FLOAT
  w.str(8, name);
  w.bytes(9, new Uint8Array([1, 2, 3, 4])); // raw_data
  return w.finish();
}

// full minimal graph with one Relu node and one initializer
const g = graphProto(
  'g',
  [
    nodeProto('Relu', ['x'], ['y']),
    nodeProto('Constant', [], ['c'], [attributeProtoInt('value_int', 5)]),
  ],
  [valueInfoProto('x')],
  [valueInfoProto('y')],
  [tensorProto('w', [2, 2])]
);
const m = modelProto(g);
const hex = Buffer.from(m).toString('hex');
console.log('len', m.length);
console.log(hex);

// expected reference: build with python onnx and print
// nodejs fs write
import { writeFileSync } from 'node:fs';
writeFileSync('tmp/mini.onnx', m);
