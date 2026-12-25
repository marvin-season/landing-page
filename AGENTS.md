# Repository Guidelines

本文件是仓库的**统一 Agent 开发规范**，配合 `.agents/skills/`（通用技能）与 `.mcp.json`（统一 MCP 配置）服务所有编码代理，不再维护工具专属的 `.cursor/` 或 `.codex/` 配置。

## Project Structure & Module Organization

This is a Next.js 16 app using React 19, TypeScript, Tailwind CSS 4, Lingui, tRPC, and Mastra. Main app code lives in `src/`: routes in `src/app`, app-level UI in `src/components`, hooks in `src/hooks`, utilities/API helpers in `src/lib`, styles in `src/styles`, and translations in `src/locales`. Shared packages live in `packages/`: `design-system` (atomic UI), `biz-ui` (reusable composed business UI), and `utils`. Static assets are in `public/`. Mastra code is in `mastra-server/`. Database/config assets live in `db/`, documentation in `docs/`, and reusable Agent Skills in `.agents/skills/`.

## Build, Test, and Development Commands

Use `ni` from `@antfu/ni` instead of invoking `pnpm` directly. `ni` detects the correct package manager from `packageManager` and lockfiles, then delegates to pnpm for this project. Run `npm list -g --depth=0` when you need to inspect globally installed tooling.

- `ni`: install dependencies, equivalent to `pnpm install` in this project.
- `nci`: perform a frozen clean install, equivalent to `pnpm install --frozen-lockfile`.
- `nr dev`: run the Next.js dev server on `http://localhost:9000`.
- `nr build`: create a production build.
- `nr start`: serve the production build on port `9000`.
- `nr check`: run Biome checks and Figma design-system / `_views/` boundary checks (`nr pilot:check`).
- `nr lint`: run `biome check --write` to lint, format, and organize imports.
- `nr format`: format supported files with Biome.
- `nr figma:pull` / `nr figma:pull-icons`: pull color tokens, component prototype snapshots, and SVG icons from the Figma master frame.
- `nr figma:sync-tokens` / `nr figma:sync-icons`: recompile local Figma token JSON / SVG files into generated CSS and `<DsIcon />` code.
- `nr pilot:check`: verify Figma token/icon sync, zero project-defined color literals in `src/styles/`, and `_views/` architecture boundaries.
- `nr lingui:extract` / `nr lingui:compile`: update and compile i18n catalogs.
- `ni <pkg>` / `ni -D <pkg>`: add runtime or dev dependencies.
- `nun <pkg>`: remove dependencies.
- `nup`: update dependencies.
- `nlx <pkg>`: download and execute a package, replacing direct `pnpm dlx` usage.

Copy `.env.example` to `.env.local` before running locally.

## Dependency & Lockfile Workflow

Do not read or manually edit generated lockfiles such as `pnpm-lock.yaml`.
When dependencies are missing or need to be refreshed, use `ni` commands so the package manager updates install artifacts and lockfiles automatically. Do not run `pnpm` directly for routine install, script, update, remove, or dlx-style commands; use `ni`, `nr`, `nci`, `nup`, `nun`, or `nlx` instead.

## Coding Style & Component Layers

Biome is the source of truth for formatting and linting (2-space indentation, recommended React/Next rules, automatic import organization). Prefer TypeScript for app code, `tsx` for React components, and kebab-case file names (e.g. `chat-mode-switcher.tsx`). Format with `nr lint` or `nr format`.

One-way package dependencies: `src` → `biz-ui` → `design-system` → `utils` (`src` may also import `design-system` and `utils` directly).

- `packages/design-system` (`@landing-page/design-system`): atomic UI with no business meaning, synced 1:1 with Figma atomic prototypes (`Button`, `Input`, `Textarea`, `Select`, `Switch`, `Tag`, `Card`, `Alert`, `Progress`, `Collapsible`, `Sheet`, `Dialog`, `DropdownMenu`, `Drawer`, `Tabs`, `RadioGroup`, `Label`, `Spinner`, `<DsIcon />`).
- `packages/biz-ui` (`@landing-page/biz-ui`): reusable composed UI blocks (`EmptyState`, `SearchInput`, `Field`, `AiInput`), corresponding to Figma's `Blocks` child area. Data, routing, and auth come in through props or slots. May depend only on `@landing-page/design-system`, `@landing-page/utils`, and `react`; must NOT depend on `next`, `next-themes`, `next-auth`, Lingui, tRPC, Zustand, `@/`, `~/server`, `mastra-server`, or app infrastructure.
- `src/`: routes, tRPC, Zustand, Lingui, NextAuth, and page-only UI in `src/app/.../_components`.
- Put new reusable composed blocks in `biz-ui` directly. Extract from `src` only at the second use (drop `@/` imports, turn hooks/store/i18n into props, then switch imports). Leave single-route UI in `_components`; do not bulk-migrate `src/components`.

## Implementation & Reuse

- 组件化开发。优先使用 `@landing-page/design-system` 里的原子组件（如 `Button`、`Input`、`Textarea`、`Select`、`Tabs`、`RadioGroup`、`Label`、`Spinner`、`DsIcon`）与 `@landing-page/biz-ui` 里的通用组合块（`EmptyState`、`SearchInput`、`Field`、`AiInput`）。不要用原生标签或另一套样式重做这些控件。
- **Figma 单一事实源（禁止手改视觉资产）**：项目的明暗 15 预设语义色、原子组件原型变量（`--ds-*`）、变体契约（`variants.json`）与 `<DsIcon />` 矢量图标均由 Figma 总 Frame 统一控制，完整规则见 `docs/design-system.md`。
  - **严禁**手动修改自动生成产物（`src/styles/themes/figma-pilot.generated.css`、`packages/design-system/src/icons/icons.generated.tsx`、`packages/design-system/figma/variants.json`、`packages/design-system/figma/snapshots/**`），改视觉请先改 Figma 后执行 `nr figma:pull`。
  - **严禁**在 `src/styles/`、`packages/design-system/src/` 或 `_views/` 中手写色值字面量（`#hex`、`rgb()`、`hsl()`、`oklch()`）或新增 Figma 未声明的 `cva` 变体；组件颜色 Token 只允许引用 15 个预设语义色变量。
  - **纯 `_views/` 边界**：`src/app/**/_views/**` 仅作纯展示，数据/路由/回调通过 `../_types.ts` 的 props/slots 注入；基于新设计稿重写 `_views/` 时保持 `_types.ts` 契约稳定，避免牵动 `_containers/`。
  - **图标与 `tailwind-merge`**：除暂含写作专用图标的 `src/app/agent/creation/` 外，全站（含 Agent 对话）禁止引入 `lucide-react`，统一使用 `<DsIcon />`；新增 `--text-ds-*` 字号 Token 时需同步检查 `packages/utils/src/index.ts` 的 `extendTailwindMerge` 规则。上述约束由 `biome.json`、`nr check`、`pre-commit` 与 CI 强制拦截。
- 尽可能使用已有组件，不要重复定义组件。先在 `packages/design-system`、`packages/biz-ui` 和当前路由的 `_components` 中查找，已有组件能覆盖需求时直接复用。
- 复用样式不要通过定义或导出 Tailwind 类名变量（如 `xxxCls`）实现，而应采用无头组件、组合组件及明确的 `variant` 统一封装样式。调用处通过组件和插槽组合 UI，不再拼接共享类名；仅使用一次的样式直接写在对应元素上。
- `cn()` / `cls()` 仅用于组件内部合并局部样式和条件类名，按普通函数传参，不使用带插值的模板标签写法，避免类名合并顺序覆盖圆角、背景等样式。
- Do not reinvent the wheel. First reuse existing project components, utilities, and dependencies; prefer mature, actively maintained libraries over hand-written implementations of common functionality. Write custom code only for requirements that existing solutions do not cover.

## Delivery Discipline

做范围明确、可验证的最小改动：

- 目标、相关代码和验收条件明确后立即动手；复杂任务列 3–5 步即可，不等待掌握整个项目。
- 只读当前问题、直接调用方和必要依赖；有多个方案时优先沿用项目现有模式与依赖，没有新证据不重开已定方案。
- 不改无关代码、不顺手重构无关历史问题；可逆细节自行决定，仅当缺失信息会改变正确性或授权范围时再问用户。
- 改前明确最小验收条件，改后优先跑该项检查；同一版本同一检查通过一次即可，不堆叠重复检查；连续两次同路径失败时切换假设而非继续叠补丁。
- 汇报进展时区分已验证事实与推测；没跑过的检查不算通过。

## Testing & Verification Checklist

Every code change must pass before committing (do NOT skip hooks with `--no-verify` or `SKIP_SIMPLE_GIT_HOOKS=1`):

1. `nr lint` — Biome format, lint, and import organization.
2. `nr check` — Biome strict check + `nr pilot:check` (Figma tokens/icons sync, zero hardcoded colors, variant contract, `_views/` boundaries).
3. `./node_modules/.bin/tsc --noEmit` — TypeScript check. If routes under `src/app/` were added, moved, or deleted, run `rm -rf .next/types .next/dev/types && ./node_modules/.bin/next typegen` first so `.next/types/validator.ts` stays in sync.
4. `nr test` — Node test runner (`node --import tsx --test` over `src/**/*.test.ts(x)` and `packages/**/*.test.ts(x)`).

Do not run `nr build` unless specifically requested, required to verify high-risk changes, or needed to diagnose a build-only failure. Keep non-test source files comfortably below Biome's 1000-line warning limit (`noExcessiveLinesPerFile`); split cohesive sub-components/hooks early. Colocate tests near the module using `*.test.ts` / `*.test.tsx`, and avoid tests that merely duplicate implementation details.

## Commit, Security & Pull Request Guidelines

- Recent commits use Conventional Commit prefixes such as `feat:`, `fix:`, `chore:`, and `refactor:`. Keep subjects short and imperative.
- AI 创建的 git 提交，说明末尾必须单独一行写 `AI提交：模型名`，例如 `AI提交：Grok 4.7`。
- **严禁提交密钥与本地状态**：绝不提交 `.env.local`、`.figma-token-cursor` 或任何 Token/密码，也不要在日志或回复中回显明文密钥。
- **默认只提交不推送**：除非用户明确要求推送，否则只执行本地 `git commit`，不自动 `git push`。

## Architecture, Docs & Domain Rules

Read `docs/architecture.md` before changing routing, API, tRPC, Mastra, or stream behavior. See `docs/design-system.md` before changing Figma tokens, icons, atomic components, or reusable blocks. See `docs/auth.md` before changing login, page gates, roles, or API auth. See `docs/i18n.md` before editing localized copy. Stream chat, admin, and Mastra details are documented in `src/lib/stream/README.md`, `src/app/[lang]/admin/README.md`, and `mastra-server/README.md`. The full index is `docs/README.md`.

- **文档同步**：行为或接口变了，就在同一次改动里更新已经描述它的文档，不要等用户再提。用 `docs/README.md` 定位文档；创作模块看 `docs/creation/`。只改与本次行为矛盾的句子，不新写文档，不重写无关章节，也不改 `docs/superpowers/` 里的历史规格和计划。
- **创作模块（`creation`）约定**：原「开放世界 / 剧本模式 / `group-chat`」已彻底移除并统一更名为「创作」（路由 `/agent/creation`、API `/api/creation`、领域代码 `src/lib/creation/`、文档 `docs/creation/`），仅保留小说模式。新增代码一律使用 `creation` / `Creation*` 命名，禁止重新引入剧本聊天室逻辑或 `World*` 导出（仅底层 SQLite 表名 `world_rooms`/`world_presets` 与本机 IndexedDB 名称 `world-novels` 保持不变以保留本机存档）。
- **小说模式迭代表**：改动 `docs/creation/novel-*.md`、`src/app/agent/creation/_components/novel/**`、`src/app/api/novel/**` 或 `src/lib/creation/novel.ts` 的功能或界面时，在同一次改动里更新 `docs/creation/novel-iterations.md`（新增轮次补行，类型用「新特性」「功能优化」「UI优化」，状态只用「未开始」「已实现」「已交付」，原行改状态不重复新增；细节写在 `docs/creation/novel-mode.md`）。
- **新增约定与技能**：需要跨任务长期保留的项目约定统一记入本文件（`AGENTS.md`）；可复用的工作流或领域知识放在 `.agents/skills/<name>/SKILL.md`（不新建 `.cursor/`、`.codex/` 等工具专属目录）。
- 必要时可以进行最小可行性的重构来简化既有代码和新需求。
- 除非特别说明，否则不需要处理多语言相关改动。明确要求处理多语言时，仅处理中文（`zh`）和英文（`en`）。
- 除非特别说明，否则不需要考虑无障碍兼容。
- 除非特别说明，否则样式默认使用 Tailwind 实现。
- 个人项目，可以修改所有代码，除非特别说明，无需考虑存量数据的迁移和兼容。

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
