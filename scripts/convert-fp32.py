import os
import sys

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
    with open('/proc/meminfo') as f:
        for line in f:
            if line.startswith('MemAvailable:'):
                return int(line.split()[1]) / 1024 / 1024
    return 0.0


free = free_mem_gb()
print(f'[mem] free {free:.1f} GB', flush=True)
if free < 4.0:
    print('ERROR: low memory', flush=True)
    sys.exit(2)

src, out = sys.argv[1], sys.argv[2]
loaded = tf.saved_model.load(src)
sig = loaded.signatures['serving_default']
converter = tf.lite.TFLiteConverter.from_saved_model(src)
converter.optimizations = []
tflite_model = converter.convert()
with open(out, 'wb') as f:
    f.write(tflite_model)
print(f'wrote {out} ({len(tflite_model)} bytes)', flush=True)
