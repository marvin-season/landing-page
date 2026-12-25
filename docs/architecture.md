# 架构说明

本文描述仓库的整体结构、运行时边界与主要数据流，便于新成员与后续迭代时对齐上下文。

## 1. 总览

项目是一个 **Next.js App Router** 全栈应用（默认开发端口 **9000**），主要包含：

- **营销 / 个人站点**：多语言落地页与简历等，路由在 `src/app/[lang]/` 下。
- **Agent 对话**：`/agent` 下的聊天界面，依赖 NextAuth 登录、tRPC 管理线程、Mastra 流式对话。
- **管理**：`[lang]/admin` 下的内部工具入口与账号改密。英文无前缀，公开地址是 `/admin`。
- **类型安全 API**：`server/` 中的 tRPC 路由，经 `src/app/api/trpc` 暴露。
- **AI 运行时配置**：`mastra-server/` 中的 Mastra 实例、Agent、工具与工作流，被 API Route 与同进程 tRPC 直接引用。

```mermaid
flowchart TB
  subgraph browser [浏览器]
    UI[React 页面与组件]
  end
  subgraph next [Next.js 应用]
    RSC[RSC / Server Components]
    API[Route Handlers /api/*]
    UI --> RSC
    UI --> API
  end
  subgraph server_code [同仓库服务端模块]
    TRPC[server/ tRPC Routers]
    MASTRA[mastra-server/ Mastra]
  end
  API --> TRPC
  API --> MASTRA
  TRPC --> MASTRA
```

## 2. 目录与职责

| 路径 | 职责 |
|------|------|
| `src/app/` | App Router 页面、`layout.tsx`、`error.tsx`、API Routes |
| `src/components/` | 应用级 UI（路由壳、尚未抽到 `biz-ui` 的组合件等） |
| `packages/design-system` | 原子组件（`@landing-page/design-system`）、Figma 同步源（`figma/`）与 `<DsIcon />` 图标系统 |
| `packages/biz-ui` | 可复用业务组合件（`@landing-page/biz-ui`）；按需抽取，不批量迁移 |
| `packages/utils` | 共享工具（`@landing-page/utils`） |
| `src/styles/` | 全局样式入口（`globals.css` 纯变量 `@theme inline` 映射）与 Figma 自动生成的明暗主题变量（`themes/figma-pilot.generated.css`，禁止手改或新增手写色值） |
| `src/lib/` | 工具函数、i18n 封装、chat/stream、tRPC 客户端封装等 |
| `src/locales/` | Lingui 编译产物与 `.po` 源（按语言分文件） |
| `server/` | tRPC `appRouter`，以及 `server/db` 里的 Prisma 数据访问 |
| `mastra-server/` | Mastra 单例、agents、tools、storage |
| `docs/` | 补充文档（i18n、技术栈、本文档等） |

### 路径别名（`tsconfig.json`）

- `@landing-page/design-system` → `packages/design-system`
- `@landing-page/biz-ui` → `packages/biz-ui`
- `@landing-page/utils` → `packages/utils`
- `@/*` → `src/*`
- `~/*` → 仓库根目录（用于引用 `server/`、`mastra-server/` 等）

### 前端组件分层

单向依赖：`src` → `biz-ui` → `design-system` → `utils`。`src` 也可以直接用 `design-system` 与 `utils`。

- **design-system**：无业务语义的原子组件（18 个 Figma 同步原子：`Button`、`Input`、`Textarea`、`Select`、`Switch`、`Tag`、`Card`、`Alert`、`Progress`、`Collapsible`、`Sheet`、`Dialog`、`DropdownMenu`、`Drawer`、`Tabs`、`RadioGroup`、`Label`、`Spinner`；以及 `<DsIcon />` 与因 `agent/` 兼容暂保留的 `Pagination`）。
- **biz-ui**：原子之上、页面之下的可复用组合块（Blocks，如 `EmptyState`、`SearchInput`、`Field`、`AiInput`）；数据、路由、鉴权全部通过 props/slots 注入。允许依赖 `design-system`、`utils`、`react`。禁止依赖 `next`、Lingui、tRPC、Zustand、NextAuth、`@/`、`~/server`、`mastra-server`。
- **utils**：共享工具，其中 `cn()` 在 `packages/utils/src/index.ts` 通过 `extendTailwindMerge` 注册了 `ds-*` 自定义字号/间距/圆角类，防止与标准 Tailwind 类合并冲突。
- **src**：路由、tRPC、Zustand、Lingui、NextAuth，以及只服务单个页面的组件（`src/app/.../_components`）。

新的可复用组合件直接写在 `packages/biz-ui`。从 `src` 抽取时：去掉 `@/` 依赖，把 hook/store/i18n 改成 props，再改 import。不要批量搬家。工作区包在 `pnpm-workspace.yaml` 的 `packages/*`。

## 3. 路由结构

### 3.1 多语言站点 `src/app/[lang]/`

- 动态段 `[lang]` 与 `src/lib/i18n/locales.ts` 中的 `locales` 对齐；`generateStaticParams` 在根 layout 中为每种语言生成静态参数。`lingui.config.ts` 从同一文件读取。
- 子路由示例：`(home)/` 首页、`resume/` 简历页、`gallery/` 仅超级管理员可访问的相册集（支持私有 R2/S3 对象存储 + Turso `gallery_assets` 短期签名访问、本地静态目录扫描与浏览器 IndexedDB 导入）、`auth/` 授权页、`bookkeeping/` 公开记账工具、`figma-pilot/` 设计系统总览页（与 Figma 原型总 Frame 1:1 对应）等。记账默认入口跳转至 `/zh/bookkeeping`，旧 `/admin/bbq` 及其子路由永久跳转至对应的新路径。
- 除 `agent/` 外，已迁移页面采用 `_types.ts` / `_views/` / `_containers/` / `_services/` 分层隔离 UI 与业务逻辑，`_views/` 为纯展示层，受 Biome 与 `nr pilot:check` 自动约束。
- 根 layout 负责：`Lingui` 服务端/客户端、`ThemeProvider`、全局样式与 `SettingsMenu`。

#### 记账区离线 PWA

记账业务数据由 `src/lib/bbq/idb-store.ts` 使用 Dexie 存入 IndexedDB。`bookkeeping/layout.tsx` 挂载 `BbqApp` 客户端页面壳，同源、同语言的记账区内导航通过 Next 支持的 History API 更新地址，原有页面组件按地址渲染；动态记录 ID 直接用于本机数据查询，不依赖服务器返回每条记录的 RSC 页面。

生产构建后生成 `public/bbq-pwa/sw.js`。Serwist 预缓存构建资源和通用 `/{lang}/bookkeeping/offline` 文档，使未访问过的本机记录网址也能离线启动。Worker 分别控制中文、英文记账路径，不缓存登录、管理、API 或 RSC 响应；新版本等待对应窗口关闭后激活，页面缓存更新不删除账本。安装清单仍使用中文启动地址。构建、资源策略、存储边界和验收步骤见 [记账 PWA](./bbq-pwa.md)。

公告是记账区的联网模块：`/bookkeeping/announcements` 在客户端页面壳中展示，公开 API 合并 Turso 公告和代码内置公告，每页 10 条；断网时可读内置公告。`/admin/bookkeeping` 管理公告，页面需要登录，管理 API 额外校验管理员角色。公告请求不读取或上传 IndexedDB 账本。详见 [公告模块](./bookkeeping-announcements.md)。

### 3.2 Agent `src/app/agent/`

- 独立 `layout.tsx`：全屏布局，读取 NextAuth 会话给侧边栏用，**不在 layout 里做登录跳转**。
- 是否需要登录由 `src/lib/page-auth.ts` 的 `protectedPages` 声明，`src/proxy.ts` 统一拦截。
- 挂载 `TankQueryClientProvider`（tRPC + React Query），侧边栏与 `ChatModeSwitcher`。
- 动态线程页：`agent/[threadId]/page.tsx`。

#### 创作（小说工作台）

`/agent/creation` 是可公开访问和索引的创作首页。`/agent/creation/works`（我的作品）、`/agent/creation/templates`（预设模板）与 `/agent/creation/[roomId]`（作品详情）要求登录。创作模块专注于长篇小说模式：通过 `/api/creation` 管理作品云端设定与预设，通过 `/api/novel` 将续写、润色和剧情归档分配给对应的 Agent（`writer`、`editor`、`archivist`、`setting-extractor`）。开发环境走本地 Magpie 代理，生产环境直连 DeepSeek。

作品页可按名称查找作品、新建空白小说或导入 TXT/Markdown；模板页的「预设模板」展示 `data/novels/template/*.json`，「我的模板」展示账号保存的创作和角色预设。小说设定（书名、文风、大纲、字数）在详情页的「设定」中与背景设定一起编辑，和章节一起保存在浏览器 IndexedDB。完整模块关系、生命周期和当前限制见[创作模块文档](./creation/README.md)。

### 3.3 认证 `src/app/[lang]/auth/`

- NextAuth v5：`src/auth.ts`（账号 + 密码，校验走 Turso `auth_users` 表上的 `verifyCredentials`）、`src/app/api/auth/[...nextauth]/route.ts`。首次没有用户时写入超级管理员 `marvin`。
- JWT session，8 小时；`session.user.id` 为登录账号。
- 唯一认证页在 `[lang]/auth`。英文无前缀，公开地址是 `/auth`；其他语言是 `/{lang}/auth`。`pages.signIn` 仍是 `/auth`。
- `/auth/signin` 与 `/auth/resume` 只做兼容跳转，并带上当前语言。
- 受保护路径由 `src/lib/page-auth.ts` 的 `protectedPages` 配置。未登录访问时 `src/proxy.ts` 跳到对应语言的 `/auth?returnTo=...`（例如 `/zh/resume` → `/zh/auth`）。认证页本身不在受保护列表里。完整路径见 [auth.md](./auth.md)。

### 3.4 管理 `src/app/[lang]/admin/`

- 需登录。聚合入口、`/admin/users` 账号列表。角色为 `super_admin` / `admin` / `guest`；只有超级管理员可以创建管理员或访客、修改密码。catch-all `[...params]`。
- 英文无前缀，公开地址是 `/admin`；其他语言是 `/{lang}/admin`。沿用 `[lang]` 的语言、主题和设置菜单。

### 3.5 国际化与 `src/proxy.ts`

- Next.js 16 使用 `src/proxy.ts` 作为请求拦截入口（不再需要根目录 `middleware.ts`）。
- 先按 `protectedPages` 做会话门闩（matcher 包含 `agent`、`admin` 和带语言前缀的受保护页），再做 locale 检测与重写。`/admin` 与 `/resume` 一样会重写到默认语言；`/{lang}/admin` 直接放行。`/auth` 会重写到默认语言；`/{lang}/auth` 直接放行。

## 4. 数据层与 API

### 4.1 tRPC

- **入口**：`src/app/api/trpc/[trpc]/route.ts` → `fetchRequestHandler` + `appRouter`。
- **聚合路由**：`server/index.ts` 组合 `user`（Turso 账号列表与是否可管理 / 创建 / 改密）、`model`、`thread`。账号、记账公告和小说额度的读写在 `server/db`，通过 Prisma Client 和 `@prisma/adapter-libsql` 连接 `TURSO_DATABASE_URL`。表结构在 `prisma/schema.prisma`，用 `nr db:push` 同步。Mastra 仍用自己的 LibSQLStore；开放世界仍用 `GROUP_CHAT_DATABASE_URL`。
- **上下文**：`server/trpc.ts` 的 `createTRPCContext` 注入 `next-auth` 的 `session`；`protectedProcedure` 要求已登录用户。
- **客户端**：`src/lib/trpc.ts` 使用 `@trpc/tanstack-react-query` 的 `TRPCProvider` / `useTRPC`；在 Agent 布局中挂载。

### 4.2 线程与 Mastra Memory

- `server/thread/index.ts` 通过 `mastra.getAgent(...).getMemory()` 操作线程列表、创建与更新等，与聊天 API 中的 `threadId` / `resourceId`（用户 id）一致。

### 4.3 Chat 流式 API

- `src/app/api/chat/route.ts`：`auth()` 校验 → `handleChatStream`（`@mastra/ai-sdk`）→ `createUIMessageStreamResponse`（`ai` 包）。
- 使用 `mastra-server` 导出的单例与默认 `AGENT_ID`。

### 4.4 其他 API

- `src/app/api/knowledge/chat/route.ts`、`src/app/api/email/test/route.ts` 等，按功能拆分。

## 5. Mastra 子系统

详见 [mastra-server/README.md](../mastra-server/README.md)。要点：

- `mastra-server/index.ts` 注册 agents（如 general、knowledge）、LibSQL storage、日志与 observability。天气和股票仍是 general agent 的工具，没有单独注册的 workflow。
- 与 Next 进程**同一 Node 运行时**内 import，无单独 HTTP 端口要求。

## 6. 前端状态与流式 UI

- **流式聊天**：`packages/utils/src/stream/` 通过 `@landing-page/utils/stream` 提供 Hook、状态归约和 SSE 工具，聊天状态统一使用 AI SDK `UIMessageChunk`；状态 Hook 默认读取 AI SDK SSE，第三方协议才需自定义 adapter。`src/lib/stream/` 保留项目请求构造与 mock 格式转换，默认发送参数为 `{ url, body }`。
- **UI 栈**：Tailwind CSS 4、Radix、Motion、统一 Markdown（unified 管线）等。

## 7. 国际化（Lingui）

- 构建链：`@lingui/swc-plugin`、`@lingui/loader`（`.po` → Turbopack）、`postinstall` 执行 `lingui compile`。
- 运行时：`src/lib/i18n/appRouterI18n.ts`（`server-only`）加载各语言 catalog；开发环境用 `.po`，生产构建用编译后的 `.js`。
- 更细的用法见 [i18n.md](./i18n.md)。

## 8. 质量与工具

- **Biome & Figma 约束门禁**：
  - `biome.json` 负责全仓 lint / format，对 `packages/design-system/src`、`src/components` 与 `src/app`（仅排除暂含写作专用图标的 `src/app/agent/creation`）禁用 `lucide-react`（统一走 Figma `<DsIcon />`），并对 `src/app/**/_views/**` 启用 `noRestrictedImports`（禁止直接引入 `next/navigation`、tRPC、React Query 等）。
  - `nr check`、`pre-commit`（经 `simple-git-hooks`）与 GitHub Actions CI（`.github/workflows/ci.yml`）同步运行 `scripts/check-figma-pilot.ts`（`nr pilot:check`），强制校验：`[figma-tokens-in-sync]`、`[figma-icons-in-sync]`、`[no-project-color-definitions]`、`[figma-preset-color-only]`、`[no-ds-hardcoded-color]`、`[figma-variant-contract]` 与 10 个已迁移 `_views/` 目录（含 Agent 对话与创作首页）的展示层边界。
  - **视觉变更规范**：Figma 内已建立 `Colors`（15 预设语义色）/ `Radius` / `Sizing` Local Variables 并与 18/18 原子原型组件绑定，另有独立 `Blocks` 子区维护可复用组合块；修改 Figma 后执行 `nr figma:pull`，完整规范与命令见 [设计系统](./design-system.md)。
- **React Compiler**：`next.config.ts` 中 `reactCompiler: true`。
- **包管理**：`pnpm`（`packageManager` 字段锁定版本）。

## 9. 相关文档

- [设计系统](./design-system.md)
- [授权路径](./auth.md)
- [技术栈清单](./tech-stack.md)
- [i18n](./i18n.md)
- [Mastra 目录说明](../mastra-server/README.md)
- [创作模块文档](./creation/README.md)
- 根目录 [README](../README.md)

版本与依赖以仓库内 `package.json` 为准；`docs/tech-stack.md` 中的版本号若与 `package.json` 不一致，以 **`package.json` 为权威**。
