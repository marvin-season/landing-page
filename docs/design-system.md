# Figma 驱动设计系统

本文档说明仓库内 **Figma 单一事实源（SSOT）** 设计系统的分层架构、同步流程与自动化门禁。

> 适用范围：全站页面（含 Agent 对话）与共享包均遵循本规范；`src/app/agent/creation/` 已接入 Figma 语义变量与基础组件，仅因部分写作专用图标尚未入库，暂保留 `lucide-react` 例外。

## 1. 四层架构与职责边界

依赖方向严格单向：`src` → `packages/biz-ui` → `packages/design-system` → `packages/utils`。

| 层级 | Figma 来源 | 代码位置 | 职责与内容 |
|------|-----------|---------|-----------|
| **Foundations（设计基础）** | Local Variables（`Colors` 15 预设语义色、`Radius`、`Sizing`）+ `Icons` 区 | `packages/design-system/figma/tokens.json`<br>`src/styles/themes/figma-pilot.generated.css`<br>`packages/design-system/src/icons/icons.generated.tsx` | 全站明暗主题语义色、组件几何/圆角 Token（`--ds-*`）与 72 个 `<DsIcon />` 矢量图标 |
| **Atoms（原子组件）** | 总 Frame `2003:2` 原子区（18/18 已绑定变量） | `packages/design-system`（`@landing-page/design-system`） | 无业务语义的原子组件：`Button`、`Input`、`Textarea`、`Select`、`Switch`、`Tag`、`Card`、`Alert`、`Progress`、`Collapsible`、`Sheet`、`Dialog`、`DropdownMenu`、`Drawer`、`Tabs`、`RadioGroup`、`Label`、`Spinner` |
| **Blocks（可复用组合块）** | 总 Frame `2003:2` 下独立 `Blocks` 子区 | `packages/biz-ui`（`@landing-page/biz-ui`）<br>`Pagination`（因 `agent/` 兼容暂保留在 `design-system`） | 由原子组合而成的通用模块：`EmptyState`、`SearchInput`、`Field`、`AiInput`、`Pagination`；禁止引入路由、鉴权、i18n 与请求客户端 |
| **Pages（业务页面）** | 派生设计稿 | `src/app/[lang]/**`、`src/app/agent/**` | 采用 `_types.ts` / `_views/` / `_containers/` / `_hooks/` / `_services/` 隔离纯展示 UI 与业务逻辑（目前 10 个 `_views/` 目录纳入 `pilot:check`） |

在线组件总览页：`/figma-pilot`（中文 `/zh/figma-pilot`），实时展示明暗 15 预设色卡、`--ds-*` 组件 Token、全部 72 个 `<DsIcon />`、18 个原子组件原型及常见 Blocks 预览。

## 2. 核心原则

1. **Figma 单一决定权**：
   - 全站色值仅允许由 Figma `Colors` Collection 的 **15 个预设语义变量**（`background`、`foreground`、`card`、`primary`、`primary-foreground`、`secondary`、`secondary-foreground`、`muted`、`muted-foreground`、`accent`、`accent-foreground`、`destructive`、`border`、`input`、`ring`）定义；组件级颜色 Token（`--ds-*-bg/fg/border`）只能引用这 15 个预设变量，禁止引入额外色值。
   - **严禁手改自动生成文件**：`src/styles/themes/figma-pilot.generated.css`、`packages/design-system/src/icons/icons.generated.tsx`、`packages/design-system/figma/variants.json` 与 `packages/design-system/figma/snapshots/**`。
2. **变体契约一致**：
   - `packages/design-system/src/*.tsx` 中的 `cva` 变体与尺寸必须以 `packages/design-system/figma/variants.json` 为准，不可在代码中私自新增 Figma 未声明的变体。
3. **图标统一走 `<DsIcon />`**：
   - 除暂含写作专用图标的 `src/app/agent/creation/` 外，全站（含 Agent 对话）禁止引入 `lucide-react` 等第三方图标库。需新增图标时先放入 Figma `Icons` 区再同步。
4. **`tailwind-merge` 自定义 Token 约定**：
   - `packages/utils/src/index.ts` 通过 `extendTailwindMerge` 注册了 `ds-*` 的字号、间距与圆角类，避免 `text-ds-button` 被误判为文字颜色而吞掉 `text-ds-button-fg`，以及避免 `h-ds-*`/`px-ds-*`/`rounded-ds-*` 与标准 Tailwind 类合并冲突。
   - 新增 `--text-ds-*` 字号 Token 时，务必确保其名称匹配 `packages/utils/src/index.ts` 中的 `DS_FONT_SIZE_RE`（必要时同步更新单测）。

## 3. 同步流程与常用命令

### 环境变量（`.env.local`，禁止提交）

```bash
FIGMA_TOKEN=figd_xxx                                  # 单 Token
# 或配置多个不同账号的 Token 轮询（遇到 429 自动切换；游标写入已忽略的 .figma-token-cursor）
FIGMA_TOKENS=figd_token_a,figd_token_b
FIGMA_PROTOTYPE_FRAME_URL=https://www.figma.com/design/<fileKey>/...?node-id=<nodeId>
```

> 注意：Figma Starter 免费版对 REST API（同账号下多 PAT 共享限额）与 Figma MCP（每月 20 次调用）有严格配额限制。

### 常用脚本

```bash
nr figma:pull                 # 从 Figma 总 Frame 拉取颜色、组件快照、变体契约与图标，并重新编译产物
nr figma:pull --fixture       # 不请求 Figma API，直接基于本地 fixture / 快照验证整套同步管线
nr figma:pull-icons           # 单独从 Figma Icons 区拉取并编译 <DsIcon />
nr figma:sync-tokens          # 仅根据本地 tokens.json 重新生成 figma-pilot.generated.css
nr figma:sync-icons           # 仅根据本地 figma/icons/*.svg 重新生成 icons.generated.tsx
nr pilot:check                # 运行全部 Figma 同步、颜色、变体契约与 _views/ 边界门禁
nr check                      # Biome + pilot:check 全量检查
```

### Figma 桌面端零配额操作技巧

- **改主色 / 语义色**：在 Figma 中按 `⌥⌘K`（或取消选中画布所有图层后点击右侧栏 **Local variables**）打开变量面板，直接修改 `Colors` 集合里的 `Light` / `Dark` 色值，所有绑定该变量的组件会立即联动更新。
- **批量创建 / 更新 Blocks 原型**：可在 Figma 桌面端通过 `Plugins → Development → New plugin` 执行本地脚本（如 `scripts/figma-seed-plugin/blocks-area.js`），直接调用 Plugin API，不消耗 MCP 或 REST API 配额。
- **Plugin API 绑定变量防黑块约定**：调用 `figma.variables.setBoundVariableForPaint(paint, "color", colorVar)` 时，必须先用该变量首个 Mode 的实际 `{ r, g, b }` 填充 `paint.color`，严禁传 `{ r: 0, g: 0, b: 0 }` 占位，否则无头截图/导出会渲染为纯黑。

## 4. 自动化门禁清单

所有检查在本地 `nr check`、Git `pre-commit`（`simple-git-hooks`）与 GitHub Actions CI（`.github/workflows/ci.yml`）自动执行：

| 门禁来源 | 规则标识 | 校验内容 |
|---------|---------|---------|
| `biome.json` | `noRestrictedImports`（全站非 `agent/creation/`） | 禁止引入 `lucide-react`，强制使用 `<DsIcon />` |
| `biome.json` | `noRestrictedImports`（`src/app/**/_views/**`） | 禁止在 `_views/` 中直接引入 `next/navigation`、`@/lib/trpc`、`@tanstack/react-query`、`axios` |
| `scripts/check-figma-pilot.ts` | `[figma-tokens-in-sync]` | 校验 `figma-pilot.generated.css` 与 `tokens.json` 编译结果完全一致 |
| `scripts/check-figma-pilot.ts` | `[figma-icons-in-sync]` | 校验 `icons.generated.tsx` 与 `figma/icons/*.svg` 编译结果完全一致 |
| `scripts/check-figma-pilot.ts` | `[no-project-color-definitions]` | 禁止在 `src/styles/globals.css`、`src/styles/themes/` 中出现手写色值字面量 |
| `scripts/check-figma-pilot.ts` | `[figma-preset-color-only]` | 校验 `tokens.json` 中组件颜色 Token 只能引用 15 个预设语义色变量 |
| `scripts/check-figma-pilot.ts` | `[no-ds-hardcoded-color]` | 禁止在 `packages/design-system/src/*.tsx` 中硬编码色值字面量 |
| `scripts/check-figma-pilot.ts` | `[figma-variant-contract]` | 校验 `packages/design-system/src/*.tsx` 的 `cva` 变体严格属于 `variants.json` 声明范围 |
| `scripts/check-figma-pilot.ts` | `_views/` 边界审计 | 拦截逻辑层 import、直接 `fetch()`、硬编码色值、任意 px 类（如 `p-[13px]`）与原生表单标签（`<button>`/`<input>`/`<select>`/`<textarea>`） |
