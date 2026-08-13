# 开发

[English](development.en.md) | **中文**

## 环境要求

- Node.js 24 或更高版本。
- npm。
- 如需运行视口冒烟测试，需要 Chrome。

安装依赖（一次）：

```sh
npm install
```

启动应用：

```sh
npm run dev
```

Vite 开发服务器会发送线程化 WASM 所需的 COOP/COEP 响应头。

## 脚本

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Vite。先运行 `copy:tfjs-wasm` 与 `fetch:model`。 |
| `npm test` | 运行全部 Vitest 测试。 |
| `npm run test:typecheck` | 对测试工程做类型检查。 |
| `npm run test:viewport` | 构建、启动，并在 Chrome 中对关键桌面/移动视口做冒烟测试。 |
| `npm run lint` | 运行 ESLint。 |
| `npm run build` | 运行 `tsc -b` 并将 Vite 输出构建到 `dist/`。 |
| `npm run preview` | 以预览响应头在本地提供 `dist/`。 |
| `npm run fetch:model` | 确保 `public/models/katago-small.bin.gz` 存在。 |
| `npm run copy:tfjs-wasm` | 将 TensorFlow.js WASM 二进制复制到 `public/tfjs/`。 |
| `npm run audit` | 运行 `npm audit --audit-level=moderate`。 |

## 工程结构

| 路径 | 内容 |
| --- | --- |
| `src/components/` | React UI、模态框、仪表盘、棋盘、面板与布局控件。 |
| `src/store/gameStore.ts` | 全局对局状态与动作。 |
| `src/engine/katago/` | 浏览器 KataGo 解析器、TensorFlow.js 模型、worker、搜索与棋盘逻辑。 |
| `src/utils/` | SGF、存储、棋谱库、分析辅助、PWA、快捷键、棋盘主题与 UI 工具。 |
| `src/data/` | 内置 SGF 棋谱。 |
| `public/` | 静态资源、PWA 文件、棋盘主题、模型文件与 Service Worker。 |
| `scripts/` | 模型/WASM 准备与视口检查。 |
| `test/` | Vitest 单元与组件测试。 |
| `docs/` | 项目文档。 |

## 模型资源

常规开发与构建命令会准备两组生成资源：

- `public/models/katago-small.bin.gz`：小型 KataGo 测试模型。
- `public/tfjs/*.wasm`：从 `@tensorflow/tfjs-backend-wasm` 复制。

这些是运行时资源，不是应用源码。若缺失，重新运行 `npm run fetch:model` 或
`npm run copy:tfjs-wasm`。

使用更强的 b18 浏览器模型测试：

```sh
FETCH_KATRAIN_MODEL=1 npm run fetch:model
```

该命令优先使用同级 `../katrain-ref/` 检出，失败时从 KataGo 训练媒体下载。

## 测试

开发时使用聚焦测试，提交较大改动前运行更全面的检查：

```sh
npm test
npm run test:typecheck
npm run lint
npm run build
```

视口测试通过 DevTools 协议启动 Chrome。在 macOS 上默认使用
`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`。可覆盖：

```sh
CHROME_PATH=/path/to/chrome npm run test:viewport
```

截图输出到 `/tmp/web-katrain-viewport-check`，除非设置了
`VIEWPORT_SCREENSHOT_DIR`。

## 开发期间的本地存储

浏览器状态可能影响手工测试。常用存储位置：

- 设置：带版本的 `web-katrain:settings:*` localStorage 键。
- 棋谱库：IndexedDB `web-katrain-library`，带 localStorage 兜底。
- 上传的模型：IndexedDB `web-katrain-models`。
- 自动保存：由 `src/utils/autoSave.ts` 管理的 web-katrain localStorage 键。

尽可能使用应用 UI 清除分析缓存或已上传模型状态。对于顽固的手工测试状态，
在浏览器开发者工具中清除站点数据。

## 常见故障排查

**模型抓取失败**

运行 `npm run fetch:model`，然后重启 Vite。如果测试自定义 URL，确保服务器
允许从应用源发起浏览器请求。

**WebGPU 不可用**

worker 应回退到 WASM 或 CPU。也可以在设置中固定后端。

**线程化 WASM 不可用**

确认页面以 COOP/COEP 响应头提供。Vite 开发与预览已配置好。

**生产应用看起来陈旧**

生产环境 Service Worker 为离线使用而激进缓存。出现应用内更新提示时使用它，
或开发时清除站点数据。
