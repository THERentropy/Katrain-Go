#!/usr/bin/env python
"""Verify a converted .tflite against the ONNX model on identical inputs.

Runs onnxruntime (fp32) and LiteRT (ai-edge-litert) on the same fixed-seed
inputs and reports per-output max abs error. The tflite spatial input is NHWC
[1,19,19,22] (onnx2tf inserted the layout bridge); the ONNX input is NCHW.

Usage: python scripts/verify-tflite.py <model.onnx> <model.tflite>
"""
import sys

import numpy as np
import onnxruntime as ort
from ai_edge_litert.interpreter import Interpreter

rng = np.random.default_rng(12345)
spatial_nchw = (rng.random((1, 22, 19, 19), dtype=np.float32) * 2 - 1)
global_arr = (rng.random((1, 19), dtype=np.float32) * 2 - 1)

# NHWC view for the tflite input.
spatial_nhwc = np.transpose(spatial_nchw, (0, 2, 3, 1)).copy()

sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
ort_out = sess.run(None, {'spatial': spatial_nchw, 'global': global_arr})

interp = Interpreter(model_path=sys.argv[2], num_threads=4)
interp.allocate_tensors()
in_details = interp.get_input_details()
out_details = interp.get_output_details()

def find_input(name):
    for d in in_details:
        if d['name'] == name:
            return d
    raise KeyError(name)

def find_output(name):
    for d in out_details:
        if d['name'] == name:
            return d
    raise KeyError(name)

# tflite tensor order for inputs/outputs is the model's declared order.
feed = {}
for d in in_details:
    n = d['name']
    if 'spatial' in n:
        feed[n] = spatial_nhwc
    elif 'global' in n:
        feed[n] = global_arr
    else:
        raise KeyError(f'unknown input {n}')

def to_quantized(arr, detail):
    """Convert float input to the tensor's dtype (int8/int16 models need quantize)."""
    dtype = np.dtype(detail['dtype'])
    if dtype == np.float32:
        return arr.astype(np.float32)
    scale, zp = detail.get('quantization', (1.0, 0))
    if dtype == np.int16:
        return np.clip(np.round(arr / scale) + zp, -32768, 32767).astype(np.int16)
    return np.clip(np.round(arr / scale) + zp, -128, 127).astype(np.int8)

def from_quantized(arr, detail):
    dtype = np.dtype(detail['dtype'])
    if dtype == np.float32:
        return arr
    scale, zp = detail.get('quantization', (1.0, 0))
    return (arr.astype(np.float32) - zp) * scale

for i, d in enumerate(in_details):
    interp.set_tensor(d['index'], to_quantized(feed[d['name']], d))
interp.invoke()

# ONNX output names equal the tflite output names (transpose_out_162 = policy,
# matmul_out_164 = policyPass, add_out_186 = value, add_out_190 = scoreValue,
# transpose_out_193 = ownership). Match by name.
sess_out_names = [o.name for o in sess.get_outputs()]
tflite_out_names = [d['name'] for d in out_details]

worst = 0.0
all_pass = True
for onnx_name, onnx_val in zip(sess_out_names, ort_out):
    if onnx_name not in tflite_out_names:
        print(f'  {onnx_name}: not found in tflite outputs {tflite_out_names}')
        all_pass = False
        continue
    tflite_idx = tflite_out_names.index(onnx_name)
    tensor_index = out_details[tflite_idx]['index']  # real tensor index, not list position
    raw = interp.get_tensor(tensor_index)
    tfl_val = np.asarray(from_quantized(raw, out_details[tflite_idx])).flatten()
    onnx_val = np.asarray(onnx_val).flatten()
    if tfl_val.shape != onnx_val.shape:
        print(f'  {onnx_name}: SHAPE MISMATCH onnx={onnx_val.shape} tflite={tfl_val.shape}')
        all_pass = False
        continue
    diff = np.abs(tfl_val - onnx_val)
    max_abs = float(diff.max())
    worst = max(worst, max_abs)
    ok = max_abs < 1e-3
    all_pass &= ok
    print(f'  {onnx_name}: maxAbs={max_abs:.3e} {("OK" if ok else "FAIL")}')

print(f'\n{"VERIFY PASSED" if all_pass else "VERIFY FAILED"} (worst abs err {worst:.3e} < 1e-3)')
sys.exit(0 if all_pass else 1)
