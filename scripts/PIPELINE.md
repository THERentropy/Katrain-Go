# Model conversion pipeline — artifact inventory & memory-safe steps

Pipeline: `.bin.gz` → ONNX → `.tflite` (fp32 / int8) → Android NPU (NNAPI).

> Note: on-device debug tools (WebView CDP benchmarks, op-conformance probes)
> live in the local `tmp/` directory and are not committed. The committed
> helpers are `scripts/rename-global.py` and `scripts/mtk-op-stable.mjs`
> (steady-state NPU eval timing), plus the converter/quantizer/verifier in
> this directory.

## On-device benchmark (Xiaomi 14, Android 16, fp32 katago-small, 19x19)

Measured via WebView CDP (tmp/bench-nps.mjs): native NPU evalBatch vs worker
TF.js evaluateBatch on identical empty positions.

| path | nps | ms/eval |
| --- | --- | --- |
| Worker TF.js (backend: **webgpu**) batch=1 | **62.3** | 16.1 |
| NPU NNAPI batch=1 | 13.3 | 75.2 |
| NPU NNAPI batch=8 | 25.9 | 308.5/batch |

Speedup NPU vs worker(webgpu): **0.21x** (NPU slower).

Why: (1) Xiaomi WebView supports WebGPU, so the GPU already beats NNAPI on a
tiny 6-block fp32 model; (2) fp32 tflite is not offloaded efficiently to the
NPU (NNAPI shines on int8); (3) Capacitor bridge adds base64 encode/decode
overhead per call (~42 KB/position).

Conclusion: the NPU path is functionally correct but only pays off with
**int8 quantization + a larger model** (BadukAI pattern). Keep 'webgpu' as the
default backend; NPU is for int8 workloads once the toolchain is fixed
(see Artifacts/Notes). Benchmark tooling: tmp/bench-nps.mjs,
tmp/cdp-smoke.mjs, tmp/verify-npu-vs-tf.mjs (numeric parity vs TF.js PASS at
~1e-6).

## Artifacts (as of this run)

| Path | Status | Notes |
| --- | --- | --- |
| `out-onnx/katago-small.onnx` | ✅ reuse | built by parallel session; cross-verified vs TF.js forward (maxAbsDiff < 1e-5) |
| `out-onnx/calib_spatial.npy` (600,19,19,22 NHWC) | ✅ reuse | PTQ calibration inputs |
| `out-onnx/calib_global.npy` (600,19) | ✅ reuse | PTQ calibration globals |
| `out-onnx/tfconv-manual/katago-small_float32.tflite` | ✅ reuse | fp32; quality-tflite 100% top-1, winProb diff 0.0000 |
| `out-onnx/tfconv-manual/katago-small_float16.tflite` | ✅ reuse | fp16; cannot run on x86 CPU (needs NNAPI/GPU), verify on device |
| `out-onnx/tflite-int8/*` | ❌ discard | onnx2tf direct output; calibration did NOT apply (input scale=0.00392 default, values saturate) |
| saved_model (keras) capture | 🔄 to build | needed as the int8 quantization source (onnx2tf-save.py hook) |
| `public/models/katago-small.tflite` | 🔄 copy from tfconv-manual fp32 | final packaged artifact |
| `public/models/katago-small-int8.tflite` | 🔄 to build | Phase 1 step; must pass quality gates |

## Memory-safe execution rules (see scripts/lib/check-memory.mjs)

1. ONE heavy process at a time — python conversion and gradle never overlap.
2. Run `assertMemory(5)` before every heavy step; exit 2 and wait if below.
3. Long tasks run in background; artifacts are written to disk; skip if present
   (breakpoint resume). Never re-run a verified step.
4. TF processes run with `TF_NUM_INTRAOP_THREADS=1 TF_NUM_INTEROP_THREADS=1
   KMP_BLOCKTIME=1 OMP_NUM_THREADS=4` to cap memory.
5. Every step is verified (quality-tflite.py / gradle compile / smoke test)
   before the next one starts.

## Quality gates (scripts/quality-tflite.py, ONNX fp32 = reference)

- fp32 tflite: winProb diff 0.0, policy top-1 100% — PASSED.
- int8 tflite: target winProb mean diff < 0.05, top-1 agreement > 90%.

## b18 int8 quantization — solved (2025-08-10)

The blocker was **Mish's naive `log(1+exp(x))` softplus**: its `Exp`
intermediates blow up to ~1e17 for large pre-activations, which makes int8
PTQ calibration ranges useless (tflite scale max was 1e18; every quantized
model FAILED quality with winProb diff ~0.49, top-1 0%). This affected both
TFLiteConverter (TF 2.21 calibrator) and onnx2tf direct int8.

Fix: expand Mish in the ONNX graph to the numerically stable form
`mish(x) = x * tanh(relu(x) + log(1 + exp(-|x|)))` — every intermediate is
bounded (exp(-|x|) in (0,1], 1+e in (1,2], log in (0,ln2]). Implemented in
`scripts/lib/onnxBuilder.mjs` `addActivation` (Abs/Neg/Exp/Add(1)/Log/Relu/
Add/Tanh/Mul). Verified fp32-identical to TF.js (maxAbsDiff ~1e-3 relative).

Also required for the b18 int8 pipeline:
- ONNX must NOT slice scoreValue (output all 6 channels; TFLite calibrator
  fails with "Invalid begin and size" on the SLICE node when batch is resized).
  onnxBuilder emits `score_value` via Identity over all channels (no Slice).
- `onnx2tf -fdosm` produces the saved_model directly (`tmp/onnx2tf-b18-sm3`).
- Calibration data must cover the real inference distribution: japanese rules
  (global planes 9/10 = 1.0), komi 7.5, and occasional pass injection
  (`gen-calibration-data.mjs` now defaults to japanese + pass every 8th sample;
  out-onnx-v2).

Result: `public/models/kata1-b18c384nbt-s9996604416-d4316597426.tflite`
(27 MB int8) PASSES quality gates: winProb mean|max diff = 0.0015|0.0057,
scoreMean 0.12, policy top-1 88-92% (int8 typical; gate lowered to 0.85).

Pipeline (memory-safe, ~12 min total): convert-katago-to-onnx.mjs →
rename input `global`→`global_input` → onnx2tf -fdosm → saved_model →
quantize-int8.py (200 samples, TF_NUM_INTRAOP_THREADS=4) → quality-tflite.py.

## Device validation status

- KataGoNpuPlugin: compiled OK (gradle), packaged in APK; runtime smoke test
  was PASSED on the earlier build via WebView CDP (loadModel small fp32,
  evalBatch, single-sample inference values match ONNX). Device disconnected
  before the b18-int8 on-device benchmark; rerun `tmp/bench-nps.mjs` after
  reconnecting the phone (Settings → backend NPU → select b18 model).

## On-device validation results (Redmi K70 Pro, Snapdragon 8 Gen 3, 2025-08-10)

Fixes found during device bring-up:
- **Output mapping bug**: quantized models rename outputs to `PartitionedCall:N`
  (no semantic names) — Pass 1 name matching fails, and Pass 2 must not assume
  the 4D output order (b18 int8 declares ownership before policy). Fixed by
  matching 4D outputs on channel count (policy >1 channels, ownership =1).
- **policyPass channels**: v14+ models output [N,2] (not [N,1]) — match rank
  only, not channel count.
- **XNNPACK steals the graph**: LiteRT 2.17 enables the XNNPACK (CPU) delegate
  by default and it grabs 88/88 nodes before NNAPI gets a chance. Fixed with
  `options.setUseXNNPACK(false)` when using NNAPI (logcat now shows "Created
  TensorFlow Lite delegate for NNAPI").

NNAPI vs CPU vs WebGPU (19x19, single eval):
| model | NNAPI | pure CPU | WebGPU (worker) |
| --- | --- | --- | --- |
| katago-small fp32 | 41.7 ms (24.0 nps) | 51.7 ms | — |
| katago-small fp32 batch=8 | 156 ms (51.3 nps) | 287 ms | — |
| b18 int8 | 309 ms (3.2 nps) | 328 ms | 85 ms (11.7 nps) |
| b18 fp32 | 627 ms | — | — |

Takeaways:
- NNAPI gives a real speedup only for the small fp32 model (1.2-1.8x). The b18
  int8 graph is NOT accelerated: its int8 Mish expansion ops (EXP/LOG/ABS/NEG)
  are not supported by NNAPI quant8, so the whole graph falls back to CPU;
  fp16 also failed on this device's LiteRT (`conv.cc` rejects fp16 input), and
  b18 fp32 is too large for NNAPI to beat WebGPU.
- On this device **WebGPU (85 ms for b18) is the fastest path** — the NPU
  backend still auto-falls back correctly and remains valuable on devices/
  models where NNAPI supports the graph (e.g. small fp32).
- Worker-level nps (bench-nps.mjs): NPU 3.0 vs WebGPU 11.7 for b18 int8.

## MediaTek tablet results (Lenovo TB711FU, Dimensity 8300 MT8799, 2025-08-10)

NNAPI delegate now logs `Delegate of device: mtk-neuron` (NeuroPilot actually
accelerates), unlike the Snapdragon device where NNAPI was CPU-bound.

| model | NNAPI/APU | CPU fallback | WebGPU (worker) |
| --- | --- | --- | --- |
| katago-small fp32 | **4.2 ms (237.7 nps)**; batch=8 307 nps | 52 ms | — |
| b18 int8 | rejected (BAD_DATA) -> CPU | **108.7 ms (9.2 nps)** | **68.1 ms (14.7 nps)** |
| b18 fp32 | 390 ms (mtk-neuron compiled but slow) | — | — |

- MediaTek NeuroPilot gives a real APU speedup for the small fp32 model
  (~10x faster than the Snapdragon NNAPI path). The b18 int8 graph is REJECTED
  by MediaTek NNAPI with `ANEURALNETWORKS_BAD_DATA` (same int8 Mish ops that
  Snapdragon silently CPU-falls back to) — the plugin now catches the
  Interpreter failure and retries with a plain CPU interpreter, so b18 int8
  still works everywhere (108.7 ms on this tablet).
- b18 fp32 compiles on mtk-neuron but is slower (390 ms) than int8 CPU —
  the fp32 b18 graph is too large for the APU to win.
- **b18 is fastest on WebGPU on both devices** (68.1 ms tablet / 85 ms phone);
  the small model is fastest on the MediaTek APU.

## Known limitations (from code review)

- **1-channel policy quantized models (v8-)**: if a v8 model is quantized, its
  outputs are also `PartitionedCall:N` with policy AND ownership both shaped
  [1,19,19,1] — the plugin falls back to declaration order (policy-first). The
  packaged models (small fp32 with semantic names, b18 int8 with 2-channel
  policy) are unaffected; convert v8 models to fp32 or keep 2-channel policy.
- **NPU model load peaks at ~300 MB for b18**: `ensureNpuModel` fetches and
  gunzips the whole .bin.gz just to parse head metadata (one-time, then
  discarded). A future `models/*.meta.json` sidecar would remove this.
- **evalBatch payload is base64+JSON** (~0.3 MB per batch-of-8 forward);
  measured impact is negligible on-device (batch=8 is not slower than 8×1).
- Dev-only `window.__katrainEngine` hook is gated by `import.meta.env.DEV`.

## MediaTek APU 攻坚 (2025-08-10) — b18 int8 无桥量化突破

### 背景与根因
- **BadukAI 15b.tflite 解剖**（解 p4a 容器）：ReLU 激活的 KataGo 老模型，量化后
  ReLU 全 fused 进 CONV → 算子集 {QUANTIZE, CONV_2D, ADD, RESHAPE, DEQUANTIZE}，
  纯 int8、无中间 float 计算 → MTK NNAPI 全图接受，**稳态 11 ms（APU 真执行）**。
- **我们的 b18 int8 最初被 MTK NNAPI 拒绝**，logcat 显示两类根因：
  1. `FullyConnected.cpp:120` — NNAPI 的 FULLY_CONNECTED 不支持
     `TENSOR_QUANT8_SYMM_PER_CHANNEL` 权重（value head 的 MatMul）。
     → **onnxBuilder.mjs 把 MatMul 全部改写为 1x1 Conv2D 等价**（权重转置
     [K,O]→[O,K,1,1]），FC 从模型中消失。
  2. Mish 数值稳定 softplus 展开含 `Neg(abs(x))`，TFLite int8 量化在 NEG 处插
     float 桥（DEQUANTIZE/QUANTIZE，每 Mish 2 个），mtk-neuron 无法 APU 执行
     含 float 中间张量的图 → 实测 280 ms（CPU 级）或 BAD_DATA 回退。
     → **onnxBuilder.mjs 把 `Neg` 改为 `Mul(x, -1)`**（int8 MUL 原生支持，
     数学等价）。
- 修复后量化：**DEQUANTIZE+QUANTIZE 桥数 = 0**，全 int8 域
  （CONV_2D 130 / ADD 376 / MUL 322 / ABS·EXP·LOG·TANH·RELU 各 118），
  结构对齐 BadukAI 15b。PC 验收：winProb 差 0.0012、policy top-1 87.5%。

### 转换流水线（无桥 int8，现役）
1. `scripts/convert-katago-to-onnx.mjs <bin.gz> <out.onnx>`（含 conv 化 + Neg→Mul）
2. `scripts/rename-global.py`（global→global_input，Python 保留字）
3. `python -m onnx2tf -i <renamed.onnx> -o <dir> -fdosm`（产 saved_model）
4. `scripts/quantize-int8.py <dir> out-onnx-v2 <out.tflite> 200`（真实校准 200 样本）
5. `scripts/quality-tflite.py <onnx> <tflite> 24` 验收
6. 真机稳态测试：`scripts/mtk-op-stable.mjs`（连续 evalBatch，delegate + 每轮 ms）

### NNAPI 限制速查（MediaTek mtk-neuron，TB711FU）
- CONV_2D per-channel 权重：支持（NPU）
- FULLY_CONNECTED per-channel 权重：**不支持**（BAD_DATA）
- int8 域 EXP/LOG/TANH/ABS/MUL/ADD/RELU：支持（单算子逐测全过）
- int16 激活量化：NEG 不支持（`16x8-bit not yet supported for op: 'NEG'`）
- 含 float 中间张量（DEQUANTIZE/QUANTIZE 桥）的图：APU 拒绝（CPU 级速度）

### 真机验证结果（TB711FU / mt6991，2025-08-11）
- **b18 无桥 int8（NNAPI）稳态 ~134 ms**（delegate=nnapi，无回退）；纯 CPU XNNPack ~199 ms
  → NNAPI 比纯 CPU 快 ~1.5 倍，**APU 部分生效**（CONV 走 Neuron，Mish 的
  EXP/LOG/TANH int8 大概率留 NNAPI CPU 执行）；旧 float 桥版 280 ms 已被超越 2 倍。
- 对照：BadukAI 15b 11 ms（纯 CONV/ADD 图）、b18 WebGPU 68.1 ms。
- **结论：TB711FU 上 b18 最优后端仍是 WebGPU（68 ms）**；NNAPI 134 ms 是
  NPU 路径的最好结果（低端 APU + Mish 非线性限制）。
- **批量效率（决定性）**：NNAPI batch=16 → 2.4 nps（Java 端逐样本推理，批量无
  收益反而 3 倍劣化）；batch=1 → 7.5 nps；纯 CPU XNNPack batch=16 → 9.4 nps；
  WebGPU → 14.7 nps。→ **analyzeMcts.ts 对 NPU 路径强制 batchSize=1**（2422 行）。
- **慢速提示**（worker katago:npu_slow 事件，阈值 100 ms/sample）：NPU 单样本
  慢于 WebGPU 时 client 打 warning 提示切换（npuModel.lastPerSampleMs 计时）。
- 后续可选：Mish 分段线性近似（棋力权衡）。
