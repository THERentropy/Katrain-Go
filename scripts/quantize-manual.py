#!/usr/bin/env python
"""Manually quantize the ONNX-converted model to full-integer int8.

Hooks onnx2tf's TFLiteConverter.from_keras_model to capture the converted
tf.keras model, then runs a hand-rolled TFLiteConverter with a representative
dataset from our calibration npy files. This bypasses onnx2tf's broken
calibration/quantization paths (2.4.0 and 2.6.8 both mis-handle it here).

Usage: python scripts/quantize-manual.py <model.onnx> <outDir> <outTflite> [calibDir]
"""
import sys
import numpy as np
import tensorflow as tf

from onnx2tf import convert

captured = []


def _gen_rep(spatial, glob):
    def gen():
        for i in range(spatial.shape[0]):
            yield {
                'spatial': spatial[i:i + 1].astype(np.float32),
                'global': glob[i:i + 1].astype(np.float32),
            }
    return gen


def _hook(model, *a, **k):
    captured.append(model)
    return tf.lite.TFLiteConverter.from_keras_model(model, *a, **k)


tf.lite.TFLiteConverter.from_keras_model = staticmethod(_hook)

onnx_path, out_dir, out_tflite = sys.argv[1], sys.argv[2], sys.argv[3]
calib_dir = sys.argv[4] if len(sys.argv) > 4 else 'out-onnx'
convert(
    input_onnx_file_path=onnx_path,
    output_folder_path=out_dir,
    tflite_backend='tf_converter',
)

if not captured:
    print('FAILED: no keras model captured')
    sys.exit(1)
model = captured[0]
print('captured keras model inputs:', [i.name for i in model.inputs])

# Keras input names may be 'spatial'/'global' or auto-generated; map by position.
spatial = np.load(f'{calib_dir}/calib_spatial.npy')
glob = np.load(f'{calib_dir}/calib_global.npy')
in_names = [i.name.split(':')[0] for i in model.inputs]

def rep_gen():
    for i in range(spatial.shape[0]):
        feed = {}
        for k, n in enumerate(in_names):
            feed[n] = (spatial[i:i + 1] if 'spatial' in n else glob[i:i + 1]).astype(np.float32)
        yield feed

converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
converter.representative_dataset = rep_gen
converter.inference_input_type = tf.int8
converter.inference_output_type = tf.int8
tflite_model = converter.convert()
with open(out_tflite, 'wb') as f:
    f.write(tflite_model)
print(f'wrote {out_tflite} ({len(tflite_model)} bytes)')
