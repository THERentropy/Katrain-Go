#!/usr/bin/env python
"""Run onnx2tf while hooking tf.saved_model.save to capture the converted
tf.keras model as a saved_model we can quantize manually.

Usage: python scripts/onnx2tf-save.py <model.onnx> <outDir> <captureDir>
"""
import sys
import traceback

import tensorflow as tf

from onnx2tf import convert

_orig_save = tf.saved_model.save


def _save(model, path, *a, **k):
    print(f'[hook] tf.saved_model.save called: path={path}', flush=True)
    try:
        _orig_save(model, capture_dir, *a, **k)
        print(f'[hook] captured saved_model -> {capture_dir}', flush=True)
    except Exception as e:
        print(f'[hook] capture failed: {e!r}', flush=True)
        traceback.print_exc()
    return _orig_save(model, path, *a, **k)


tf.saved_model.save = _save

capture_dir = sys.argv[3]
convert(input_onnx_file_path=sys.argv[1], output_folder_path=sys.argv[2])
print('[hook] onnx2tf convert finished', flush=True)
