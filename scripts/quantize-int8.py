#!/usr/bin/env python
"""Quantize a captured keras saved_model to full-integer int8 tflite.

Runs as its OWN process (memory-safe step in the pipeline):
  - loads the saved_model once (smaller footprint than onnx2tf + keras)
  - feeds the calibration dataset in batches of 32 to cap peak memory
  - limits TF threads via env (TF_NUM_INTRAOP_THREADS etc.)

Usage: python scripts/quantize-int8.py <savedModelDir> <calibDir> <outTflite>
"""
import os
import sys

import numpy as np
import tensorflow as tf


def free_mem_gb():
    if os.name == 'nt':
        import ctypes

        class MEMORYSTATUSEX(ctypes.Structure):
            _fields_ = [
                ('dwLength', ctypes.c_ulong),
                ('dwMemoryLoad', ctypes.c_ulong),
                ('ullTotalPhys', ctypes.c_ulonglong),
                ('ullAvailPhys', ctypes.c_ulonglong),
                ('ullTotalPageFile', ctypes.c_ulonglong),
                ('ullAvailPageFile', ctypes.c_ulonglong),
                ('ullTotalVirtual', ctypes.c_ulonglong),
                ('ullAvailVirtual', ctypes.c_ulonglong),
                ('ullAvailExtendedVirtual', ctypes.c_ulonglong),
            ]

        stat = MEMORYSTATUSEX()
        stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
        ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat))
        return stat.ullAvailPhys / (1024 ** 3)
    # Linux
    with open('/proc/meminfo') as f:
        for line in f:
            if line.startswith('MemAvailable:'):
                return int(line.split()[1]) / 1024 / 1024
    return 0.0


MIN_MEM_GB = 4.5
free = free_mem_gb()
print(f'[mem] free {free:.1f} GB', flush=True)
if free < MIN_MEM_GB:
    print(f'ERROR: free memory {free:.1f} GB < {MIN_MEM_GB} GB; aborting (rerun later)', flush=True)
    sys.exit(2)

if len(sys.argv) < 4:
    print('Usage: python scripts/quantize-int8.py <savedModelDir> <calibDir> <outTflite>')
    sys.exit(2)

saved_model_dir, calib_dir, out_tflite = sys.argv[1], sys.argv[2], sys.argv[3]
num_samples = int(sys.argv[4]) if len(sys.argv) > 4 else 0  # 0 = all

is_h5 = os.path.isfile(saved_model_dir) and saved_model_dir.endswith(('.h5', '.keras'))

if is_h5:
    # Keras h5: load once, quantize with from_keras_model.
    import keras as _keras
    custom = {}
    try:
        from onnx2tf.onnx2tf import SavedModelBridgeLayer
        custom['SavedModelBridgeLayer'] = SavedModelBridgeLayer
        print('registered SavedModelBridgeLayer', flush=True)
    except Exception as e:
        print(f'custom layer unavailable: {e!r}', flush=True)
    keras_model = _keras.models.load_model(saved_model_dir, compile=False, custom_objects=custom)
    in_names = [t.name.split(':')[0] for t in keras_model.inputs]
    print(f'keras inputs: {in_names}', flush=True)
else:
    # SavedModel: use the structured signature (the flat `sig.inputs` of
    # onnx2tf flatbuffer_direct models are unknown_* placeholders, but the
    # keyword inputs are correct: spatial / global_input).
    loaded = tf.saved_model.load(saved_model_dir)
    signatures = list(loaded.signatures.keys())
    print(f'signatures: {signatures}', flush=True)
    sig = loaded.signatures[signatures[0]]
    _, kwargs_spec = sig.structured_input_signature
    in_names = list(kwargs_spec.keys())
    print(f'signature inputs: {in_names}', flush=True)

spatial = np.load(os.path.join(calib_dir, 'calib_spatial.npy')).astype(np.float32)
glob = np.load(os.path.join(calib_dir, 'calib_global.npy')).astype(np.float32)
print(f'calib shapes: spatial {spatial.shape} global {glob.shape}', flush=True)


def rep_gen():
    # Cap per-yield batch to limit peak memory during calibration. The
    # onnx2tf flatbuffer_direct graphs assume batch=1 (fixed-shape reshapes),
    # so feed one sample at a time.
    batch = 1
    limit = spatial.shape[0] if num_samples <= 0 else min(num_samples, spatial.shape[0])
    for i in range(0, limit, batch):
        feed = {}
        for name in in_names:
            if 'spatial' in name:
                feed[name] = spatial[i : i + batch]
            else:
                feed[name] = glob[i : i + batch]
        yield feed


if is_h5:
    converter = tf.lite.TFLiteConverter.from_keras_model(keras_model)
else:
    converter = tf.lite.TFLiteConverter.from_saved_model(saved_model_dir)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
converter.representative_dataset = rep_gen
converter.inference_input_type = tf.int8
converter.inference_output_type = tf.int8
tflite_model = converter.convert()

with open(out_tflite, 'wb') as f:
    f.write(tflite_model)
print(f'wrote {out_tflite} ({len(tflite_model)} bytes)', flush=True)
