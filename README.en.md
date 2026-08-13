# Katrain-Go

**English** | [中文](README.md)

Katrain Go is a browser-based Go study app inspired by
[KaTrain](https://github.com/sanderland/katrain). It runs KataGo-style neural
network evaluation locally in the browser with TensorFlow.js, keeps the search
work off the main thread in a Web Worker, and can be installed as an offline
PWA. There is no analysis server to run.

## Highlights

**Analyze games**

- Top-move hints, principal variations, ownership, policy, win rate, and score
  lead.
- Quick, fast, and full-game analysis passes with per-position caching.
- KaTrain-style move quality, phase summaries, and game reports.

**Study and play**

- Play against browser KataGo with KaTrain-style AI strategies: `default`,
  `rank`, `scoreloss`, `policy`, `weighted`, `pick`, `local`, `tenuki`,
  `territory`, `influence`, `jigo`, `simple`, and `settle`.
- Teach mode, byo-yomi clocks, resign/pass handling, manual scoring, and 9x9,
  13x13, or 19x19 boards.
- Branching move trees with notes, setup stones, markup, and SGF-compatible
  export.
- Study tools: interactive fundamentals lessons, a score-estimation quiz, a
  "climb the ranks" tournament ladder against calibrated bots, and a
  searchable pro game library. Open any of them from the menu's Study &
  Practice section or the command palette.

**Load and save**

- Import SGF files by picker, paste, drag and drop, or Online-Go game URL.
- Import board positions from a photo or live camera capture, or reconstruct a
  game from a top-down board video (beta).
- Store games in an IndexedDB library with folders, bundled famous games, and
  zip backup/restore.
- Auto-save the current session and recover after a crash or reload.

**Use it anywhere**

- Responsive desktop and mobile layouts.
- Board themes, UI themes, keyboard shortcuts, command palette, gamepad
  navigation, sound, and haptics.
- UI language options for English, Chinese, Korean, Japanese, French, German,
  Spanish, and Italian.
- Offline app shell, default model, TensorFlow.js WASM files, and board assets
  are cached by the production service worker.

## Quick Start

Use Node.js 24 or newer for the closest match to CI.

```sh
npm install
npm run dev
```

The first dev or production build may take a moment. The `predev` and
`prebuild` hooks copy TensorFlow.js WASM files into `public/tfjs/` and ensure
the small KataGo test model exists at `public/models/katago-small.bin.gz`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server with COOP/COEP headers. |
| `npm test` | Run the Vitest suite. |
| `npm run test:typecheck` | Type-check the tests. |
| `npm run test:viewport` | Run the Chrome viewport smoke test. |
| `npm run lint` | Run ESLint. |
| `npm run build` | Type-check and build the production app. |
| `npm run preview` | Serve the production build locally with preview headers. |

## Android APK

This project can be packaged as a local Android WebView app with Capacitor.

Requirements:

- Node.js 24 or newer.
- Android SDK installed. Create `android/local.properties` with your SDK
  location (e.g. `sdk.dir=C:/Users/<you>/AppData/Local/Android/Sdk`);
  `local.properties` is not committed.
- JDK 17 or newer with `JAVA_HOME` set and `java` available on `PATH`.
- Gradle 9.6.1 or newer 9.6.x available on `PATH`. The Android project uses
  Android Gradle Plugin 9.2.0.

Build a sideloadable debug APK:

```sh
npm run android:debug
```

The APK will be written to:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

To refresh the native Android project after web changes without compiling:

```sh
npm run android:sync
```

To open the project in Android Studio:

```sh
npm run android:open
```

The Vite build may warn that some chunks are larger than 500 kB. That warning
does not block APK generation.

## Android NPU acceleration (LiteRT / NNAPI)

On Android the neural-network forward pass can run on the device NPU (Qualcomm
Hexagon, MediaTek APU, etc.) through LiteRT (TensorFlow Lite) + NNAPI, while
the MCTS search stays in the WebView worker — the same CPU/NPU split used by
native Go apps.

- The bundled `.tflite` models are loaded natively by `KataGoNpuPlugin`
  (`android/app/src/main/java/app/webkatrain/`), which bridges `npu:load_model`
  / `npu:eval_batch` messages from the worker to the LiteRT interpreter:
  - `public/models/katago-small.tflite` — float32, for `katago-small.bin`
  - `public/models/kata1-b18c384nbt-s9996604416-d4316597426.tflite` — int8
    (27 MB) for the b18 model; int8 gives the best NPU throughput
  - The asset is derived from the model URL (`*.bin` → `*.tflite`), so any
    converted model can be dropped into `public/models/`.
- Select **Settings → Engine → NPU** to prefer the native path; it falls back
  to the WebGPU chain automatically when the plugin is unavailable.
- Smaller boards (9×9 / 13×13) are padded to 19×19 for the fixed-shape model
  and cropped back afterwards (policy/ownership).

### Converting models to `.tflite` (int8 for NPU)

The bundled int8 model is produced by the pipeline in `scripts/` — see
`scripts/PIPELINE.md` for the full recipe and NNAPI compatibility notes. In
short:

1. `scripts/convert-katago-to-onnx.mjs` parses the `.bin.gz` and emits an ONNX
   graph. Two rewrites make the result NPU-friendly:
   - `MatMul` heads are expressed as equivalent 1×1 `Conv2D` (NNAPI rejects
     per-channel-quantized `FullyConnected` weights),
   - the numerically stable Mish expansion uses `Mul(x, -1)` instead of `Neg`
     (TFLite int8 quantization inserts float dequantize/quantize bridges on
     `Neg`, which stops MediaTek/Qualcomm NPUs from executing the graph).
2. Rename the `global` input (`scripts/rename-global.py`), convert with
   `onnx2tf -fdosm`, then quantize with `scripts/quantize-int8.py` (200
   calibration samples from `scripts/gen-calibration-data.mjs`).
3. Verify with `scripts/quality-tflite.py` (winProb diff < 0.01, top-1 ≥ 85%)
   and, on device, with `scripts/mtk-op-stable.mjs` (steady-state ms per eval).

The result is a fully-int8 graph with zero float bridges — the same operator
shape used by native NPU Go apps. Measured on a MediaTek mt6991 tablet: b18
int8 through NNAPI runs ~134 ms/sample vs ~199 ms plain CPU (XNNPack); the NPU
path batches at batch=1 for MCTS (NNAPI batch > 1 is slower per sample on
MediaTek), and falls back to the WebGPU chain automatically on any failure.

To try it: build the APK (`npm run android:debug`), install it on a device with
an NPU, open Settings → Engine and pick **NPU**. The engine status bar shows
the active backend.

## Models and Performance

The bundled model is a tiny KataGo test network, about 3.6 MB compressed, so the
app can boot quickly on ordinary laptops and phones. It is useful for smoke
testing and casual UI work, not strong analysis.

For real analysis, Settings offers the recommended browser-practical b18
network:

`kata1-b18c384nbt-s9996604416-d4316597426.bin.gz` (~96 MB)

You can also enter a KataGo model URL or upload `.bin`, `.gz`, or `.bin.gz`
weights for the session. The parser supports KataGo model versions 8 through
16. Uploaded browser models are capped at 128 MB.

The engine prefers **NPU** by default (the native Android LiteRT/NNAPI path via
`KataGoNpuPlugin`), falling back to the TensorFlow.js WebGPU chain, then WASM,
then CPU when it is unavailable. In a plain browser there is no NPU plugin, so
the WebGPU chain is used directly. A slow-NPU warning (`katago:npu_slow`) is
emitted once when the NPU path is slower than WebGPU would be, so you know to
switch back.

Threaded WASM needs `SharedArrayBuffer`, which browsers only expose when the
page is cross-origin isolated:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Vite dev and preview send these headers. The production build includes
`public/_headers` for hosts that honor it. GitHub Pages still works without
custom headers, but WASM runs single-threaded there; WebGPU is unaffected.

## Documentation

- [Documentation index](docs/README.md)
- [Architecture](docs/architecture.md)
- [Engine](docs/engine.md)
- [Development](docs/development.md)
- [Deployment](docs/deployment.md)
- [Runtime diagrams](docs/diagram.md)

## Acknowledgments

This project is built upon the following open-source projects:

- [Sir-Teo/web-katrain](https://github.com/Sir-Teo/web-katrain) — the browser port of KaTrain that this project is based on
- [sanderland/katrain](https://github.com/sanderland/katrain) — the original KaTrain desktop Go training tool and our inspiration
- [kaya-go/kaya](https://github.com/kaya-go/kaya) — Kaya, the source of the Kaya-style (`KA`) SGF analysis data format supported by this project
