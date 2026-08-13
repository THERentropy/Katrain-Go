# 引擎

[English](engine.en.md) | **中文**

引擎是一个浏览器原生的 KataGo 风格流水线，由 TypeScript、TensorFlow.js 与
专门的 Web Worker 构建。它不是 KataGo 二进制的包装，也不需要后端服务器。

## 关键文件

| 文件 | 职责 |
| --- | --- |
| `src/engine/katago/client.ts` | 主线程 worker 客户端与请求记账。 |
| `src/engine/katago/worker.ts` | 模型加载、后端选择、特征提取、请求队列与 worker 响应。 |
| `src/engine/katago/loadModelV8.ts` | KataGo `.bin` 模型版本 8 至 16 的解析器。 |
| `src/engine/katago/modelV8.ts` | TensorFlow.js 模型图构建与前向传播。 |
| `src/engine/katago/featuresV7Fast.ts` | KataGo v7 风格输入的快速特征张量填充。 |
| `src/engine/katago/fastBoard.ts` | 紧凑棋盘表示、合法着手检查、劫、提子、征子与棋盘大小设置。 |
| `src/engine/katago/analyzeMcts.ts` | PUCT/MCTS 搜索、扩展、rollout 评估、PV 与势力聚合。 |
| `src/engine/katago/evalV8.ts` | 网络价值与目数输出的后处理。 |
| `src/engine/katago/backendFallback.ts` | TensorFlow.js 后端偏好与回退辅助。 |

## 模型加载

默认模型 URL 指向 `models/katago-small.bin.gz`，通过应用 base path 解析。
`scripts/fetch-katago-small-model.mjs` 在缺失时下载这个微型测试网络。

需要更强本地分析时，设置中提供：

`kata1-b18c384nbt-s9996604416-d4316597426.bin.gz`

开发者也可以运行：

```sh
FETCH_KATRAIN_MODEL=1 npm run fetch:model
```

该命令在 `../katrain-ref/katrain/models/` 存在时复制 b18 模型，否则下载到
`public/models/`。

运行时，worker：

1. 归一化所请求的后端。
2. 抓取模型 URL 或 blob URL。
3. 需要时用 `pako` 解压 gzip 权重。
4. 解析 KataGo 二进制模型。
5. 构建并预热 TensorFlow.js 模型。
6. 缓存已加载模型，直到模型 URL 改变。

支持的模型版本为 8 至 16。meta 编码器版本或主干块类型不受支持的模型会快速
失败，并显示可见的引擎错误。

上传模型接受 `.bin`、`.gz` 或 `.bin.gz` 文件，为浏览器实用性上限为 128 MB。

## 后端

默认后端偏好为 `npu`（Android 原生 LiteRT/NNAPI 路径）。NPU 不可用或预热
失败时，worker 回退到 `webgpu`，再到 `wasm`，最后到 `cpu`。

线程化 WASM 依赖 `SharedArrayBuffer`，需要跨源隔离响应头：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

没有这些响应头应用仍可运行；只是无法使用线程化 WASM。

## 特征提取

worker 将当前 `BoardState` 以及先前的棋盘、最近着手、贴目、规则与保守虚着
设置转换为 KataGo v7 风格张量：

- 空间输入：活动棋盘上的 22 个通道。
- 全局输入：19 个数值。
- 最近历史：最多最近五手。
- 劫与上一劫特征。
- 气（liberty）图与征子特征。
- 中国规则的区域特征。

这部分用可复用的 typed-array 暂存缓冲区做了优化，重复分析不会大量分配内存。

## MCTS 分析

`MctsSearch` 结合神经网络 policy/value 输出与 PUCT 风格树搜索。一次常规分析
请求可控制：

- 访问次数与最大时间。
- 批大小。
- 最大子着手数。
- Top-K 候选数。
- 主要变化长度。
- 关注区域。
- 根节点噪声。
- 随机对称采样。
- 树复用。
- 势力模式：`none`、`root` 或 `tree`。

返回负载包含根节点胜率、根节点目差、目数自对弈、目数标准差、访问次数、
policy、势力分布、势力标准差，以及带访问次数、先验、目差损失、胜率损失、
目数、PV 与可选着手势力分布的候选着手。

根节点数值以黑方视角存储。

## 分析模式

store 以多种方式使用引擎：

- 交互式分析：为棋盘 UI 搜索当前局面。
- 持续分析：当前节点变化时自动刷新。
- 快速棋局分析：仅价值的批量评估，用于快速整线扫描。
- 标准棋局分析：对当前棋线做低访问次数 MCTS。
- 全盘棋局分析：对选中节点或失误做指定访问次数的 MCTS。
- AI 着手选择：运行分析，并通过配置的 KaTrain 风格策略选择着手。
- 自对弈到终局：重复 AI 着手选择直到对局结束。

主线程 `analysisQueue` 在请求到达 worker 前处理取消、过期、优先级与缓存
复用。

## AI 策略

策略列表对应 KaTrain 概念：`default`、`rank`、`scoreloss`、`policy`、
`weighted`、`pick`、`local`、`tenuki`、`territory`、`influence`、`jigo`、
`simple`、`settle`。

多数策略使用访问次数、policy、目数损失或棋形/领地启发式在候选着手间选择。
`simple` 与 `settle` 需要每手势力分布，因此它们会请求启用着手势力分布的
较慢分析。
