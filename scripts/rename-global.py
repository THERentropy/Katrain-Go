# scripts/rename-global.py
# 重命名 ONNX 输入 'global' -> 'global_input'（Python 保留字，onnx2tf 会崩）
import sys
import onnx

src = sys.argv[1]
dst = sys.argv[2]
m = onnx.load(src)
n = 0
for i in m.graph.input:
    if i.name == 'global':
        i.name = 'global_input'
        n += 1
for nd in m.graph.node:
    for k in range(len(nd.input)):
        if nd.input[k] == 'global':
            nd.input[k] = 'global_input'
            n += 1
onnx.save(m, dst)
print('renamed refs:', n, '| inputs:', [i.name for i in m.graph.input])
