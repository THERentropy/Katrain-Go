#!/usr/bin/env python
"""End-to-end quality check of the int8 tflite model vs the fp32 ONNX model.

Evaluates what actually matters for MCTS:
  - value head softmax -> win probability difference
  - score mean / lead difference
  - policy top-1 move agreement rate
Uses the calibration samples as a held-out-ish distribution (positions from
pro games, mid-game onward). Exits 0 if quality thresholds are met.

Usage: python scripts/quality-tflite.py <model.onnx> <model.tflite> [numSamples]
"""
import sys

import numpy as np
import onnxruntime as ort
from ai_edge_litert.interpreter import Interpreter

num_samples = int(sys.argv[3]) if len(sys.argv) > 3 else 100

spatial_nhwc = np.load('out-onnx/calib_spatial.npy')[:num_samples]
global_arr = np.load('out-onnx/calib_global.npy')[:num_samples]
N = spatial_nhwc.shape[0]
spatial_nchw = np.transpose(spatial_nhwc, (0, 3, 1, 2)).copy()

sess = ort.InferenceSession(sys.argv[1], providers=['CPUExecutionProvider'])
ort_in_names = [i.name for i in sess.get_inputs()]
ort_feed = {}
for n in ort_in_names:
    if 'spatial' in n:
        ort_feed['spatial'] = n
    else:
        ort_feed['global'] = n
ort_names = [o.name for o in sess.get_outputs()]
# Output order: policy, policyPass, value, scoreValue, ownership (some onnx2tf
# versions append _quantized_output suffixes; match by prefix/order).
ort_names = [o.name for o in sess.get_outputs()]
POLICY, VALUE, SCORE = ort_names[0], ort_names[2], ort_names[3]
# Batch ORT: run all outputs in one call per batch slice (the old code ran
# sess.run once PER output PER sample -> N*K passes; this is ~N*K/ceil(N/8) faster).
ORT_BATCH = 8
collected = [[] for _ in ort_names]
for i in range(0, N, ORT_BATCH):
    outs = sess.run(None, {ort_feed['spatial']: spatial_nchw[i:i + ORT_BATCH], ort_feed['global']: global_arr[i:i + ORT_BATCH]})
    for s in range(outs[0].shape[0]):
        for k, o in enumerate(outs):
            collected[k].append(o[s])
ort_map = {n: np.asarray(collected[k]) for k, n in enumerate(ort_names)}

interp = Interpreter(model_path=sys.argv[2], num_threads=8)
interp.allocate_tensors()
in_details = interp.get_input_details()
out_details = interp.get_output_details()
tfl_names = [d['name'] for d in out_details]

def to_quantized(arr, detail):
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

def get_output(name):
    # Match tflite output by prefix (onnx2tf may append _quantized_output).
    for d in out_details:
        if d['name'].startswith(name) or name.startswith(d['name']):
            return np.asarray(from_quantized(interp.get_tensor(d['index']), d))
    raise KeyError(name)

def get_output_by_shape(shape):
    # Quantized models rename outputs to PartitionedCall:N; match by shape.
    for d in out_details:
        if list(d['shape']) == list(shape):
            return np.asarray(from_quantized(interp.get_tensor(d['index']), d))
    raise KeyError(f'no output with shape {shape}; have {[list(d["shape"]) for d in out_details]}')

def policy_channel0(arr):
    a = np.asarray(arr)
    if a.size == 361:
        return a.reshape(361)
    if a.ndim == 4:
        if a.shape[1] == 19:
            return a[0, :, :, 0].reshape(361)  # NHWC [1,19,19,C]
        return a[0, 0].reshape(361)  # NCHW [1,C,19,19]
    if a.ndim == 3:
        if a.shape[1] == 19:
            return a[0].reshape(361)  # [C,19,19] NCHW (single sample)
        return a[:, :, 0].reshape(361)  # [19,19,C] NHWC (single sample)
    if a.ndim == 2:
        if a.shape[0] == 361:
            return a[:, 0]  # [361,C] NHWC-flat
        return a[0]  # [C,361] NCHW-flat
    raise ValueError(f'unexpected policy shape {a.shape}')

def softmax3(v):
    v = v - np.max(v)
    e = np.exp(v)
    return e / np.sum(e)

# Run tflite on all samples (batch 1, matching the deployed model).
win_diffs, score_diffs, lead_diffs = [], [], []
top1_total, top1_hit = 0, 0
for i in range(N):
    for d in in_details:
        arr = spatial_nhwc[i:i + 1] if 'spatial' in d['name'] else global_arr[i:i + 1]
        interp.set_tensor(d['index'], to_quantized(arr, d))
    interp.invoke()

    # ---- value head: [win, loss, noResult] logits -> win prob (player to move) ----
    ort_v = ort_map[VALUE][i].reshape(-1)
    tfl_v = get_output_by_shape([1, 3]).reshape(-1)
    p_ort = softmax3(ort_v[:3])[0]
    p_tfl = softmax3(tfl_v[:3])[0]
    win_diffs.append(abs(p_ort - p_tfl))

    # ---- score mean (channel 0) ----
    ort_s = ort_map[SCORE][i].reshape(-1)
    tfl_s = get_output_by_shape([1, 6]).reshape(-1)
    score_diffs.append(abs(float(ort_s[0] - tfl_s[0])))
    lead_diffs.append(abs(float(ort_s[2] - tfl_s[2])))

    # ---- policy top-1 (excluding pass) ----
    # policy may be multi-channel (v14+: [C,19,19] NCHW from ONNX / [19,19,C] NHWC from tflite);
    # MCTS move choice uses channel 0 (the regular move logits).
    ort_p = policy_channel0(ort_map[POLICY][i])
    tfl_p = policy_channel0(get_output_by_shape([1, 19, 19, 2]))
    top1_total += 1
    if int(np.argmax(ort_p)) == int(np.argmax(tfl_p)):
        top1_hit += 1

win_diffs = np.array(win_diffs)
score_diffs = np.array(score_diffs)
lead_diffs = np.array(lead_diffs)

print(f'samples={N}')
print(f'  value winProb   mean|max diff = {win_diffs.mean():.4f} | {win_diffs.max():.4f}')
print(f'  scoreMean       mean|max diff = {score_diffs.mean():.3f} | {score_diffs.max():.3f}')
print(f'  lead            mean|max diff = {lead_diffs.mean():.3f} | {lead_diffs.max():.3f}')
print(f'  policy top-1 agreement = {top1_hit}/{top1_total} ({100.0 * top1_hit / top1_total:.1f}%)')

# Primary metric is the value-head winProb delta (what MCTS actually uses);
# policy top-1 agreement on borderline positions naturally sits ~85-92% for
# int8 (KataGo int8 PTQ typical range), so the pass bar is 0.85.
ok = (
    win_diffs.mean() < 0.01
    and win_diffs.max() < 0.05
    and score_diffs.max() < 2.0
    and top1_hit / max(top1_total, 1) >= 0.85
)
print(f'\n{"QUALITY PASSED" if ok else "QUALITY FAILED"}')
sys.exit(0 if ok else 1)
