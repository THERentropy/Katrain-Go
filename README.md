# Katrain-Go

[English](README.en.md) | **中文**

Katrain Go 是一个运行在浏览器中的围棋学习应用，灵感来自
[KaTrain](https://github.com/sanderland/katrain)。它通过 TensorFlow.js 在浏览器
本地运行 KataGo 风格的神经网络评估，把搜索工作放到 Web Worker 中执行以免阻塞
主线程，并且可以作为离线 PWA 安装使用。**无需运行任何分析服务器。**

## 功能亮点

**棋局分析**

- 最佳着手提示、主要变化图、势力分布、策略（policy）、胜率与目差。
- 快速、标准与全盘三种分析模式，按棋形位置缓存结果。
- KaTrain 风格的着手质量评估、阶段总结与棋局报告。

**学习与对弈**

- 与浏览器中的 KataGo 对弈，支持 KaTrain 风格 AI 策略：`default`、
  `rank`、`scoreloss`、`policy`、`weighted`、`pick`、`local`、`tenuki`、
  `territory`、`influence`、`jigo`、`simple`、`settle`。
- 教学模式、读秒时钟、认输/虚着处理、人工数子，以及 9x9、13x13、19x19
  棋盘。
- 分支棋谱树，支持解说、摆子、标记与 SGF 兼容导出。
- 学习工具：互动基础课程、目数估算测验、与校准机器人对弈的"升段"锦标赛
  阶梯，以及可搜索的职业棋谱库。均可从菜单的"学习与练习"区块或命令面板
  打开。

**载入与保存**

- 通过文件选择、粘贴、拖放或 Online-Go 棋局 URL 导入 SGF 文件。
- 通过照片或实时摄像头拍摄导入棋盘局面，或从俯拍棋盘视频重建对局（测试版）。
- 在 IndexedDB 棋谱库中保存棋局，支持文件夹、内置名局与 zip 备份/恢复。
- 自动保存当前会话，崩溃或刷新后可恢复。

**随处使用**

- 响应式桌面与移动端布局。
- 棋盘主题、界面主题、键盘快捷键、命令面板、手柄导航、音效与触感反馈。
- 界面语言支持英语、中文、韩语、日语、法语、德语、西班牙语与意大利语。
- 生产环境 Service Worker 会缓存离线应用外壳、默认模型、TensorFlow.js WASM
  文件与棋盘资源。

## 快速开始

使用 Node.js 24 或更高版本，与 CI 环境最接近。

```sh
npm install
npm run dev
```

首次开发或生产构建可能需要一些时间。`predev` 与 `prebuild` 钩子会把
TensorFlow.js WASM 文件复制到 `public/tfjs/`，并确保小型 KataGo 测试模型
存在于 `public/models/katago-small.bin.gz`。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动带 COOP/COEP 头部的 Vite 开发服务器。 |
| `npm test` | 运行 Vitest 测试套件。 |
| `npm run test:typecheck` | 对测试代码做类型检查。 |
| `npm run test:viewport` | 运行 Chrome 视口冒烟测试。 |
| `npm run lint` | 运行 ESLint。 |
| `npm run build` | 类型检查并构建生产版本。 |
| `npm run preview` | 以预览头部在本地提供生产构建。 |

## Android APK

本项目可通过 Capacitor 打包为本地 Android WebView 应用。

环境要求：

- Node.js 24 或更高版本。
- 已安装 Android SDK。在 `android/local.properties` 中填写 SDK 位置
  （例如 `sdk.dir=C:/Users/<you>/AppData/Local/Android/Sdk`）；
  `local.properties` 不会被提交。
- JDK 21 或更高版本，设置 `JAVA_HOME` 且 `java` 在 `PATH` 中。
- `PATH` 中有 Gradle 9.6.1 或更新的 9.6.x 版本。Android 工程使用
  Android Gradle Plugin 9.2.0。

构建可侧载的调试 APK：

```sh
npm run android:debug
```

APK 会输出到：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Web 改动后如需刷新原生 Android 工程但不编译：

```sh
npm run android:sync
```

在 Android Studio 中打开工程：

```sh
npm run android:open
```

Vite 构建可能提示某些 chunk 超过 500 kB。该警告不影响 APK 生成。

## Android NPU 加速（LiteRT / NNAPI）

在 Android 上，神经网络前向传播可通过 LiteRT（TensorFlow Lite）+ NNAPI 运行在
设备 NPU（高通 Hexagon、联发科 APU 等）上，而 MCTS 搜索仍留在 WebView 的
worker 中——这与原生围棋应用使用的 CPU/NPU 分工一致。

- 随附的 `.tflite` 模型由 `KataGoNpuPlugin`
  （`android/app/src/main/java/app/webkatrain/`）原生加载，该插件把 worker 的
  `npu:load_model` / `npu:eval_batch` 消息桥接到 LiteRT 解释器：
  - `public/models/katago-small.tflite` —— float32，用于 `katago-small.bin`
  - `public/models/kata1-b18c384nbt-s9996604416-d4316597426.tflite` —— int8
    （27 MB），用于 b18 模型；int8 在 NPU 上吞吐最佳
  - 资源名由模型 URL 派生（`*.bin` → `*.tflite`），因此任何转换好的模型都
    可以直接放入 `public/models/`。
- 在 **设置 → 引擎 → NPU** 中选择原生路径；当插件不可用时自动回退到 WebGPU
  链路。
- 小棋盘（9x9 / 13x13）会填充到 19x19 以匹配固定形状模型，之后再裁剪回来
  （policy/ownership）。

### 将模型转换为 `.tflite`（int8 用于 NPU）

随附的 int8 模型由 `scripts/` 中的流水线生成——完整配方与 NNAPI 兼容性说明
见 `scripts/PIPELINE.md`。简要流程：

1. `scripts/convert-katago-to-onnx.mjs` 解析 `.bin.gz` 并输出 ONNX 图。两处
   重写使结果更适配 NPU：
   - `MatMul` 头部改写为等价的 1x1 `Conv2D`（NNAPI 拒绝按通道量化
     `FullyConnected` 权重），
   - 数值稳定的 Mish 展开使用 `Mul(x, -1)` 而非 `Neg`
     （TFLite int8 量化会在 `Neg` 上插入 float 反量化/量化桥，导致联发科/高通
     NPU 无法执行整张图）。
2. 重命名 `global` 输入（`scripts/rename-global.py`），用 `onnx2tf -fdosm`
   转换，再用 `scripts/quantize-int8.py` 量化（200 个来自
   `scripts/gen-calibration-data.mjs` 的校准样本）。
3. 用 `scripts/quality-tflite.py`（winProb 差 < 0.01、top-1 ≥ 85%）验证，
   并在设备上用 `scripts/mtk-op-stable.mjs`（每次评估的稳态毫秒数）验证。

最终得到零 float 桥的全 int8 图——与原生 NPU 围棋应用使用相同的算子形态。
在联发科 mt6991 平板上实测：b18 int8 经 NNAPI 约 134 ms/样本，而纯 CPU
（XNNPack）约 199 ms；NPU 路径在 MCTS 中以 batch=1 批处理（联发科上 NNAPI
batch > 1 每样本更慢），任何失败都会自动回退到 WebGPU 链路。

试试看：构建 APK（`npm run android:debug`），安装到带 NPU 的设备，打开
设置 → 引擎并选择 **NPU**。引擎状态栏会显示当前生效的后端。

## 模型与性能

随附模型是一个小型 KataGo 测试网络，压缩后约 3.6 MB，应用可在普通笔记本和
手机上快速启动。它适用于冒烟测试与日常界面调试，不适用于高强度分析。

真正分析时，设置中提供适合浏览器的推荐 b18 网络：

`kata1-b18c384nbt-s9996604416-d4316597426.bin.gz`（约 96 MB）

你也可以输入 KataGo 模型 URL，或为本会话上传 `.bin`、`.gz`、`.bin.gz` 权重。
解析器支持 KataGo 模型版本 8 至 16。浏览器上传模型上限为 128 MB。

引擎默认优先使用 **NPU**（Android 原生 LiteRT/NNAPI 路径，通过
`KataGoNpuPlugin`），不可用时自动回退到 TensorFlow.js WebGPU，再到 WASM，
最后到 CPU。在浏览器中由于没有 NPU 插件，会直接走 WebGPU 链路。当 NPU
路径比 WebGPU 慢时，会提示一次 `katago:npu_slow` 警告，提醒你切回。

线程化 WASM 需要 `SharedArrayBuffer`，而浏览器只在页面处于跨源隔离状态时
才暴露它：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Vite 开发与预览模式会发送这些头部。生产构建包含 `public/_headers` 供支持的
主机使用。GitHub Pages 无需自定义头部也能工作，但那里的 WASM 只能单线程
运行；WebGPU 不受影响。

## 文档

- [文档索引](docs/README.md)
- [架构](docs/architecture.md)
- [引擎](docs/engine.md)
- [开发](docs/development.md)
- [部署](docs/deployment.md)
- [运行时图](docs/diagram.md)

## 致谢

本项目构建于以下开源项目之上，特此致谢：

- [Sir-Teo/web-katrain](https://github.com/Sir-Teo/web-katrain) —— KaTrain 的浏览器移植版，本项目的前身与基础
- [sanderland/katrain](https://github.com/sanderland/katrain) —— 原版 KaTrain 桌面围棋训练工具，本项目的灵感来源
- [kaya-go/kaya](https://github.com/kaya-go/kaya) —— Kaya，本项目支持的 Kaya 风格（`KA`）SGF 分析数据格式的来源


