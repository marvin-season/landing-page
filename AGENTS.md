# Repository Guidelines

## Project Structure & Module Organization

This is a Next.js 16 app using React 19, TypeScript, Tailwind CSS 4, Lingui, tRPC, and Mastra. Main app code lives in `src/`: routes in `src/app`, app-level UI in `src/components`, hooks in `src/hooks`, utilities/API helpers in `src/lib`, styles in `src/styles`, and translations in `src/locales`. Shared packages live in `packages/`: `design-system` (atomic UI), `biz-ui` (reusable composed business UI), and `utils`. Static assets are in `public/`. Mastra code is in `mastra-server/`. Database/config assets live in `db/`, and documentation is in `docs/`.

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

## Coding Style & Naming Conventions

Biome is the source of truth for formatting and linting. It uses 2-space indentation, recommended React/Next rules, and automatic import organization. Prefer TypeScript for app code, `tsx` for React components, and kebab-case file names when matching existing patterns, for example `chat-mode-switcher.tsx`. Keep atomic UI in `packages/design-system`, reusable composed business UI in `packages/biz-ui`, and page-only components near their route in `_components`. See `.cursor/rules/component-layers.mdc`.

格式化组件时执行已有脚本即可，例如 `nr lint` 或 `nr format`。

## Implementation & Reuse

- 组件化开发。优先使用 `@landing-page/design-system` 里的原子组件（如 `Button`、`Input`、`Textarea`、`Select`、`Tabs`、`RadioGroup`、`Label`、`Spinner`、`DsIcon`）与 `@landing-page/biz-ui` 里的通用组合块（`EmptyState`、`SearchInput`、`Field`、`AiInput`）。不要用原生标签或另一套样式重做这些控件。
- **Figma 单一事实源（禁止手改视觉资产）**：项目的明暗 15 预设语义色、原子组件原型变量（`--ds-*`）、变体契约（`variants.json`）与 `<DsIcon />` 矢量图标均由 Figma 总 Frame 统一控制，完整规则见 `docs/design-system.md`。**严禁**手动修改自动生成产物（`src/styles/themes/figma-pilot.generated.css`、`packages/design-system/src/icons/icons.generated.tsx`、`packages/design-system/figma/variants.json`），**严禁**在 `src/styles/`、`packages/design-system/src/` 或 `_views/` 中手写色值字面量或新增 Figma 未声明的 `cva` 变体；新增 `--text-ds-*` 字号 Token 时需同步检查 `packages/utils/src/index.ts` 的 `extendTailwindMerge` 规则。该约束已由 `biome.json`、`nr check`、`pre-commit` 与 CI 强制拦截。
- 尽可能使用已有组件，不要重复定义组件。先在 `packages/design-system`、`packages/biz-ui` 和当前路由的 `_components` 中查找，已有组件能覆盖需求时直接复用。
- 复用样式不要通过定义或导出 Tailwind 类名变量（如 `xxxCls`）实现，而应采用无头组件、组合组件及明确的 `variant` 统一封装样式。调用处通过组件和插槽组合 UI，不再拼接共享类名；仅使用一次的样式直接写在对应元素上。
- `cn()` / `cls()` 仅用于组件内部合并局部样式和条件类名，按普通函数传参，不使用带插值的模板标签写法，避免类名合并顺序覆盖圆角、背景等样式。
- Do not reinvent the wheel. First reuse existing project components, utilities, and dependencies; prefer mature, actively maintained libraries over hand-written implementations of common functionality.
- Follow official documentation and best practices for the installed framework and library versions. Choose solutions based on project compatibility, reliability, accessibility, performance, and maintenance cost.
- Write custom code only for requirements that existing solutions do not cover. Keep integration code minimal and avoid unnecessary dependencies, abstractions, or duplicate implementations.

## Testing Guidelines

Run `nr test` for the Node test runner (`node --import tsx --test` over `src/**/*.test.ts(x)` and `packages/**/*.test.ts(x)`). Run `nr check` before submitting changes. Do not run `nr build` unless it is specifically requested, required to verify high-risk changes, or needed to diagnose a build-only failure, because production builds are time-consuming in this project. If adding tests, colocate them near the module or use a clear `*.test.ts` / `*.test.tsx` naming pattern, and add the runner command to `package.json`.

## Commit & Pull Request Guidelines

Recent commits use Conventional Commit prefixes such as `feat:`, `fix:`, `chore:`, and `refactor:`. Keep subjects short and imperative, for example `feat: add chat transcript export`. Pull requests should include a concise description, linked issue, screenshots or recordings for UI changes, environment notes, and verification commands.

AI 创建的提交，说明末尾必须单独一行写 `AI提交：模型名`，例如 `AI提交：Grok 4.7`。

## Architecture & Agent Notes

Read `docs/architecture.md` before changing routing, API, tRPC, Mastra, or stream behavior. See `docs/design-system.md` before changing Figma tokens, icons, atomic components, or reusable blocks. See `docs/auth.md` before changing login, page gates, roles, or API auth. See `docs/i18n.md` before editing localized copy. Stream chat, admin, and Mastra details are documented in `src/lib/stream/README.md`, `src/app/[lang]/admin/README.md`, and `mastra-server/README.md`. The index is `docs/README.md`.

行为或接口变了，就在同一次改动里更新已经描述它的文档，不要等用户再提。用 `docs/README.md` 定位文档；开放世界看 `docs/open-world/`。只改与本次行为矛盾的句子，不新写文档，不重写无关章节，也不改 `docs/superpowers/` 里的历史规格和计划。不确定有没有文档写到这块时，先查索引再决定。


必要时可以进行最小可行性的重构来简化既有代码和新需求

除非特别说明，否则不需要处理多语言相关改动。明确要求处理多语言时，仅处理中文（`zh`）和英文（`en`）。

除非特别说明，否则不需要考虑无障碍兼容。

除非特别说明，否则样式默认使用tailwind实现

个人项目，可以修改所有代码，除非特别说明，无需考虑存量数据的迁移和兼容。

修改完一次代码后，必须执行 `nr check` 和 `nr lint` 检查代码是否符合规范。

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
