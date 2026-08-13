# 部署

[English](deployment.en.md) | **中文**

本项目是一个静态 Vite 应用。生产构建输出 `dist/`，可部署到 GitHub Pages 或
任何能提供 JavaScript、WASM、压缩模型文件与 Service Worker 的静态托管。

## 构建

```sh
npm ci
npm run build
```

构建会执行：

- TypeScript 工程构建。
- Vite 生产构建。
- 在 `dist/version.json` 生成版本元数据。
- prebuild 钩子复制/下载 TensorFlow.js WASM 文件与小型模型。

本地预览结果：

```sh
npm run preview
```

## 基础路径

`vite.config.ts` 按以下顺序计算 Vite base path：

1. `VITE_BASE_URL`
2. `BASE_URL`
3. `GITHUB_REPOSITORY` 中的 GitHub 仓库名
4. `/`

该值会被归一化为以 `/` 开头和结尾。对于名为 `web-katrain` 的仓库，GitHub
Pages 构建会使用 `/web-katrain/`。

部署到非常规位置时使用显式基础路径：

```sh
VITE_BASE_URL=/my/path/ npm run build
```

## GitHub Pages

仓库包含 `.github/workflows/deploy-pages.yml`。推送到 `main` 或手动触发时，
它会：

1. 以 LFS 支持检出仓库。
2. 使用 npm 缓存配置 Node 24。
3. 运行 `npm ci`。
4. 运行 `npm run build`。
5. 将 `dist/` 上传为 Pages 工件。
6. 通过 `actions/deploy-pages` 部署。

> 注：当前在线地址为部署仓库后生成的新 URL（本项目已迁移到新仓库，旧地址
> 不再使用）。

## 响应头

为了获得最佳 WASM 性能，请提供以下响应头：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

它们启用 `SharedArrayBuffer`，TensorFlow.js WASM 的线程化执行依赖它。

Vite 开发与预览服务器会设置这些头部。生产构建自带 `public/_headers`：

```text
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
```

Netlify、Cloudflare Pages 等托管可识别该文件。GitHub Pages 不支持自定义响应
头，因此那里的 WASM 只能单线程运行。应用仍然可用，WebGPU 不受此限制影响。

## Service Worker 与离线缓存

生产应用在页面加载后注册 `sw.js`。开发构建不注册 Service Worker。

Service Worker 预缓存：

- 应用外壳。
- 清单与 PWA 图标/截图。
- 小型默认模型。
- TensorFlow.js WASM 文件。
- 内置棋盘与棋子资源。

离线时，导航请求回退到缓存的应用外壳。静态资源采用缓存优先。其他同源 GET
请求在运行时缓存。

## 更新

构建会生成 `version.json`，包含包版本、git 哈希、提交日期与构建日期。生产
客户端定期并在窗口聚焦时轮询该文件。检测到新的 git 哈希后，应用可显示
"可更新"横幅。

Service Worker 还监听 `SKIP_WAITING`，允许 UI 激活等待中的 worker 并重载。

## 静态托管清单

- 从同一源提供 `index.html`、`404.html`、`manifest.webmanifest`、`sw.js`、
  模型文件、WASM 文件与生成的 JS/CSS。
- 将 `.gz` 模型文件作为文件保留；不要解压或屏蔽它们。
- 子目录部署时使用正确的 Vite base path。
- 托管支持时添加 COOP/COEP 响应头。
- 确保部署了 `404.html`，供需要它的托管做 SPA 回退。
