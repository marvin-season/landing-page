# Landing Page

Next.js 全栈落地页与 Agent 演示项目。版本以根目录 `package.json` 为准。

## Stack

- [Next.js](https://nextjs.org/) 16 — App Router、RSC、Route Handlers
- [React](https://react.dev/) 19 — UI
- [TypeScript](https://www.typescriptlang.org/) 7 — 类型
- [Tailwind CSS](https://tailwindcss.com/) 4 — 样式
- [shadcn/ui](https://ui.shadcn.com/) 3 — 原子组件在 `packages/design-system`
- [Biome](https://biomejs.dev/) — lint / format（替代 ESLint 与 Prettier）
- [Lingui](https://lingui.dev/) — i18n，见 [docs/i18n.md](./docs/i18n.md)
- [tRPC](https://trpc.io/) + [TanStack Query](https://tanstack.com/query/latest) — 类型安全 API
- [Mastra](https://mastra.ai/) — Agent 运行时，见 [mastra-server/README.md](./mastra-server/README.md)
- [RxJS](https://rxjs.dev/) — 响应式流
- [`@antfu/ni`](https://github.com/antfu/ni) + `corepack enable` — 包管理入口（本仓库为 pnpm）

## Architecture

- [架构说明](./docs/architecture.md)
- [Figma 设计系统](./docs/design-system.md)
- [文档索引](./docs/README.md)
- [记账 PWA：离线使用、构建与验收](./docs/bbq-pwa.md)
- [Agent 开发规范](./AGENTS.md)（统一入口，配合 `.agents/skills/` 与 `.mcp.json`）

工作区包：

- `packages/design-system` — 18 个 Figma 同步原子组件与 `<DsIcon />` 图标系统（`@landing-page/design-system`）
- `packages/biz-ui` — 可复用业务组合块（`@landing-page/biz-ui`，如 `EmptyState`、`SearchInput`、`Field`、`AiInput`），按需抽取
- `packages/utils` — 共享工具与 `ds-*` 扩展 `tailwind-merge`（`@landing-page/utils`）

## Editor

打开仓库后按提示安装 [`.vscode/extensions.json`](./.vscode/extensions.json) 中的推荐扩展。

- 必装：[Biome](https://marketplace.visualstudio.com/items?itemName=biomejs.biome)
- 一并推荐：Tailwind CSS IntelliSense、i18n Ally、Python、Code Spell Checker
- 不要安装 ESLint / Prettier；工作区已关闭二者，保存时只走 Biome

## Quality & Figma Design System

Biome 是唯一的 lint / format 工具，配置在 `biome.json`（含非 `agent/` 禁 `lucide-react` 与 `_views/` 目录的 `noRestrictedImports` 约束）。全站明暗 15 预设语义色、18 个原子组件原型参数（`--ds-*`）、变体契约（`variants.json`）与 72 个 `<DsIcon />` 图标均由 Figma 单一控制，**不要直接修改项目中的色值变量、变体契约或自动生成产物**，详见 [docs/design-system.md](./docs/design-system.md)（组件总览见 `/figma-pilot`）。

```bash
nr check          # 全量检查（Biome + Figma 同步与颜色/变体/视图门禁，CI 同款）
nr lint           # 检查并写入修复
nr format         # 只格式化
nr check:staged   # 只处理 git staged 文件
nr figma:pull     # 从 Figma 总 Frame 同步颜色、组件快照、变体契约与图标
nr pilot:check    # 单独运行 Figma 同步漂移、禁止手写色值、变体契约与 _views/ 边界检查
```

`simple-git-hooks` 会在 `pre-commit` 自动跑 `pnpm check:staged && pnpm pilot:check`：格式化、校验暂存文件并拦截违规色值或未同步的 Figma 产物，修不掉的错误会拦截提交。临时跳过：

```bash
SKIP_SIMPLE_GIT_HOOKS=1 git commit
```

## Quick Start

```bash
cp .env.example .env.local
nvm use v22.16.0 && corepack enable && npm install -g @antfu/ni@25.0.0
ni
nr dev
```

开发服务默认在 [http://localhost:9000](http://localhost:9000)。

也可以直接用 pnpm：

```bash
pnpm install
pnpm dev
```

常用命令：`nr build`、`nr start`、`nr lingui:extract`、`nr lingui:compile`。日常安装与脚本请用 `ni` / `nr`，不要直接改 `pnpm-lock.yaml`。
