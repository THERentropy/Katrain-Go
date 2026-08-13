# 架构

[English](architecture.en.md) | **中文**

本项目是一个带本地分析引擎的单页 React 应用。UI 与对局状态运行在主线程上。
KataGo 模型加载、神经网络推理与 MCTS 都在专门的 Web Worker 中执行，因此
分析过程中棋盘始终保持响应。

## 运行时总览

```mermaid
flowchart LR
  User["User input"] --> UI["React components"]
  UI --> Store["Zustand game store"]
  Store --> Client["KataGoEngineClient"]
  Client <--> Worker["KataGo Web Worker"]
  Worker --> TFJS["TensorFlow.js backend"]
  Worker --> Search["MCTS search"]
  Store --> Storage["localStorage / IndexedDB"]
  Store --> UI
```

## 主线程

主线程负责用户体验：

- `src/main.tsx` 安装错误处理器、注册生产环境 Service Worker、安排生产环境
  更新检查，并挂载 React。
- `src/App.tsx` 是顶层应用组件。
- `src/components/Layout.tsx` 协调桌面/移动端布局、模态层、拖放、命令面板、
  键盘快捷键、手柄导航、照片棋盘导入与 store 动作。
- 功能组件如 `GoBoard`、`MoveTree`、`AnalysisPanel`、`GameReportModal`、
  `LibraryPanel`、`SettingsModal`、`PhotoBoardModal` 渲染应用的不同部分。

React 组件不应直接与 worker 通信。它们从 `useGameStore` 读取状态并调用动作。

## 对局 Store

`src/store/gameStore.ts` 是应用核心。它整合了：

- 当前棋盘、行棋方、提子、贴目与规则。
- 一棵 `GameNode` 树，每个节点持有自己的着手、结果 `GameState`、SGF 属性、
  解说、可选终局状态与可选分析结果。
- UI 模式：分析、持续分析、教学模式、插入/编辑模式、关注区域选择、AI 对弈
  与棋局分析进度。
- 设置：模型 URL、TensorFlow.js 后端偏好、访问次数（visits）、棋盘主题、
  语言、计时设置、训练阈值与 AI 策略。
- 设置、棋谱库状态、当前对局自动保存与已上传模型状态的持久化钩子。

分析结果挂在棋谱树节点上。这样各分支可以保留自己的缓存分析结果，也让 SGF
导出能够包含与每个局面关联的分析数据。

## 引擎边界

`src/engine/katago/client.ts` 为 `src/engine/katago/worker.ts` 创建单例
`Worker`。客户端暴露三个异步操作：

- `init`：在分析前加载模型与后端。
- `analyze`：运行 MCTS，返回候选着手、根节点数值、policy 与势力分布。
- `evaluate` / `eval_batch`：仅运行价值推理，用于快速棋局扫描。

worker 协议定义在 `src/engine/katago/types.ts`。消息是普通的可序列化对象，
可以通过 `postMessage` 跨越 worker 边界。

worker 内部，请求通过 promise 队列串行化。交互式分析可以取代更早的交互式
任务，后台任务则按组单独跟踪。

## 分析队列

`src/utils/analysisQueue.ts` 位于主线程的引擎客户端之上。它额外提供：

- 交互式、AI 着手、自对弈与棋局分析任务的优先级排序。
- 按组取消。
- 过期结果检测。
- 有界的内存结果缓存。

store 使用该队列处理持续分析、AI 着手、快速/标准/全盘棋局分析与自对弈。

## 存储

本项目仅使用浏览器存储：

- 设置存放在 `localStorage`，使用带版本的键。
- 棋谱库位于 IndexedDB 数据库 `web-katrain-library`，带 localStorage 兜底。
- 上传的模型权重可存放在 IndexedDB 数据库 `web-katrain-models`。
- 自动保存会保存当前对局，用于崩溃或刷新后的恢复。
- 生产环境 Service Worker 会缓存应用外壳、默认模型、WASM 二进制、图标与
  棋盘资源。

不存在服务端持久化。

## 数据格式

- SGF 导入/导出由 `src/utils/sgf.ts` 处理。
- KaTrain 风格的 `KT` 分析数据由 `src/utils/katrainSgfAnalysis.ts` 编解码。
- Kaya 风格的 `KA` 分析数据由 `src/utils/kayaSgfAnalysis.ts` 编解码。
- Online-Go 链接通过 `src/utils/ogs.ts` 解析。

## 项目不变式

- 支持的棋盘大小为 9、13、19。
- 分析数值以黑方视角存储：`rootWinRate` 是黑方胜率，`rootScoreLead` 是黑方
  目差。
- worker 消息必须保持可序列化。
- 模型 URL 在抓取前会归一化，保证部署在子路径下也能工作。
- 不要绕过 store 修改棋谱树；UI 应调用 store 动作。
