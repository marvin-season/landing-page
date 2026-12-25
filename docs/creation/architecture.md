# 创作模块运行架构

## 1. 页面

| 路由 | 组件 | 职责 |
| --- | --- | --- |
| `/agent/creation` | [`CreationPage`](../../src/app/agent/creation/(lobby)/page.tsx) | 公开首页，介绍小说创作台并链接到我的作品与预设模板 |
| `/agent/creation/works` | [`CreationLobby`](../../src/app/agent/creation/_components/creation-lobby.tsx) | 我的作品（按名称搜索；按云端与本机正文的最近修改时间倒序）、新建空白小说、导入小说、本机存档与创建作品 |
| `/agent/creation/templates` | [`CreationTemplatesLobby`](../../src/app/agent/creation/_components/creation-templates-lobby.tsx) | 预设模板（`data/novels/template/*.json`）与我的创作 / 角色预设 |
| `/agent/creation/[roomId]` | [`CreationRoomView`](../../src/app/agent/creation/_components/creation-room/index.tsx) | 渲染 [`NovelPanel`](../../src/app/agent/creation/_components/novel/novel-panel.tsx)，配合顶栏、设定侧栏与设定弹窗 |

**创建作品**：作品页的「创建作品」以 `lion-and-mouse`（伊索寓言模板之一）为初始值；预设模板页的「使用模板」以所选模板派生，「我的模板 → 使用预设」以创作预设为初始值。由 [`CreationEditor`](../../src/app/agent/creation/_components/creation-editor.tsx) 编辑设定，提交时 `POST /api/creation/rooms` 创建小说作品，并初始化本机 IndexedDB 存档后进入详情。当前内置模板为 5 则可续写的伊索寓言（`data/novels/template/*.json`）。

**详情页结构**：

- [`RoomHeader`](../../src/app/agent/creation/_components/creation-room/room-header.tsx)：书名（支持就地重命名）、章节统计与生成状态、文件菜单锚点、构思历史按钮、设定侧栏开关与「设定」按钮。小说生成中时「设定」不可用。阅读区滚回顶部附近时展开顶栏，离开顶部一小段后平滑收起（带滞回，避免贴顶抖动）；编辑章节或打开设定时隐藏。
- [`CreationNotes`](../../src/app/agent/creation/_components/creation-room/creation-notes.tsx)：宽屏显示为右侧栏，窄屏以对话框打开。展示角色公开资料，背景、前置剧情、场景、事实和规则可分别展开（当前场景默认展开）。
- [`SettingsSheet`](../../src/app/agent/creation/_components/creation-room/settings-sheet.tsx)：居中对话框，上方是 [`ArchiveActions`](../../src/app/agent/creation/_components/creation-room/archive-actions.tsx)（仅复制创作设定、结束 AI 创作），下方是 `CreationEditor`（含小说名称、文风、大纲、角色与从正文回填设定）。结束后只保留存档操作，见[小说模式 · 设定来源](./novel-mode.md#3-设定来源)。

## 2. 模块分层

| 层 | 位置 | 内容 |
| --- | --- | --- |
| 页面与表单 | `src/app/agent/creation/` | 首页、我的作品和预设模板共用 `(lobby)` 常驻顶栏（品牌名「创作」），登录后可退出；作品详情、编辑器、详情壳 `creation-room/`、小说工作台 `novel/` |
| 作品读取 | [`use-creation-room.ts`](../../src/app/agent/creation/_components/use-creation-room.ts) | 读取与定时同步作品元数据和设定 |
| 小说状态 | [`novel/use-novel.ts`](../../src/app/agent/creation/_components/novel/use-novel.ts)、[`novel/use-novel-storage.ts`](../../src/app/agent/creation/_components/novel/use-novel-storage.ts) | 前者负责 Writer/Editor/Archivist 请求、流式草稿、完成判定、上下文压缩归档和 Fork；后者负责 IndexedDB 读写、草稿恢复和存档同步 |
| 小说纯函数 | `novel/model.ts`、`plot-edit.ts`、`context-compression.ts`、`import-novel.ts`、`chapter-*.ts` | 数据结构、小说任务上下文、续写摘要归档、导入导出、章节文本与差异 |
| 浏览器客户端 | [`client.ts`](../../src/lib/creation/client.ts) | `creationRequest`、`downloadText` |
| Route Handlers | [`api/creation/[[...path]]`](../../src/app/api/creation/[[...path]]/route.ts)、[`api/novel`](../../src/app/api/novel/route.ts) | 登录、同源校验、房间所有权、请求解析 |
| 领域与服务 | `src/lib/creation/` | `model.ts` 数据契约、`http.ts` 路由分发、`store.ts` 存档、`provider.ts` 模型调用、`session.ts` 会话标识、`novel.ts` 小说任务接口、`creation-template-model.ts` 模板类型与纯函数、`creation-templates.ts` 模板读写（Node fs）、`extract-creation-template.ts` 从小说提取模板 |
| Agent | [`mastra-server/agents/creation-agents.ts`](../../mastra-server/agents/creation-agents.ts) | 小说的 `writer`、`editor`、`archivist` 和 `setting-extractor` |

小说的 AI SDK 流由服务端消费，浏览器读取可重连任务的正文快照。

## 3. 作品与设定配置

`CreationRoom`（[`model.ts`](../../src/lib/creation/model.ts)）包含 `kind`（固定为 `"novel"`）、`status`（`draft` / `active` / `ended`）、`config`、`sourceTemplateId`、`version`、`snapshots`、`createdAt`、`updatedAt`。

- 列表只返回 `kind = "novel"` 的作品；每次 `configure` 使 `version + 1` 并追加配置快照。
- 作品默认 `status` 为 `draft`，直到作者点「结束 AI 创作」变为 `ended`。

`CreationConfig` 字段：

| 字段 | 约束 | 用途 |
| --- | --- | --- |
| `title` | ≤60 | 作品名称；首次打开小说时作为书名默认值 |
| `background` | 必填，≤8000 | 背景故事，随设定送入 Writer 上下文 |
| `priorContext` | 可选，≤8000 | 已发生的前置剧情，随完整设定发送 |
| `scene` | 必填，≤2000 | 初始场景 |
| `rules` / `facts` | ≤4000 | 世界规则 / 已确认公共事实 |
| `storyGoal` | ≤4000 | 保存小说设定时写入小说大纲 |
| `characters` | 2～7 位，名称、ID 唯一 | 角色资料全部交给 Writer；第一个启用角色的 `model` 作为写作模型 |

角色字段：`name`、`identity`、`personality`、`goal`、`publicInfo`、`privateInfo`、`style`、`model`（默认 `deepseek/deepseek-chat`）、`enabled`、可选 `avatar`。

**前置剧情**：[`PriorContextField`](../../src/app/agent/creation/_components/prior-context-field.tsx) 支持粘贴，或从 TXT / Markdown（≤2 MB）追加导入，合并后不超过 8000 字。导入小说的「背景总结」文件时只取总结正文，不读取文件里的元数据。

## 4. 数据归属

| 数据 | 权威来源 | 说明 |
| --- | --- | --- |
| 作品元数据、背景设定、配置快照 | 服务端 libSQL `world_rooms`（每个作品一份 JSON 文档加列表摘要） | 默认 `file:./db/group-chat.db`，与 Mastra 单聊数据库分开 |
| 创作预设、角色预设 | `world_presets` | 与作品互不影响，创建作品时复制配置快照 |
| 小说设定、章节、续写摘要（`checkpoint`） | 浏览器 IndexedDB `world-novels.novels`，键为 `${ownerId}:${roomId}` | 摘要归档只改 `checkpoint`，正文仍完整保留；不随房间跨设备同步。删除或仅复制设定不处理这份数据，「复制整本小说」会复制正文和摘要 |
| 小说生成任务 | 服务端 libSQL `novel_runs`，本机 IndexedDB `world-novel-runs` | 服务端保存短期输出快照，浏览器保存任务 ID 和草稿上下文。多实例部署需让各实例连接同一 `GROUP_CHAT_DATABASE_URL` |

## 5. 接口

`/api/creation/*` 由 [`createCreationHandlers`](../../src/lib/creation/http.ts) 分发。所有请求都要求登录，非 GET 请求要求同源 `Origin`，作品读写都会校验所有者。

| 方法与路径 | 作用 |
| --- | --- |
| `GET models` | 返回 DeepSeek 可选模型 ID 列表（供编辑器 datalist） |
| `POST connection` | 用指定模型做一次纯文本连接测试 |
| `GET/POST presets`，`PATCH/DELETE presets/:id` | 预设列表、新建、更新、删除 |
| `GET/POST templates`，`POST templates/extract` | 读取 / 保存预设模板、从正文提取模板 |
| `GET rooms` / `POST rooms` | 作品列表（最多 200 个）/ 创建小说作品 |
| `GET rooms/:id` | 读取作品设定与元数据 |
| `PATCH rooms/:id` | `configure`（带 `expectedVersion`）、`rename`、`end` |
| `DELETE rooms/:id` | 删除作品云端记录 |

`/api/novel` 由 [`createNovelHandlers`](../../src/lib/creation/novel.ts) 处理。Next.js 在返回受理响应后运行对应的 Agent，浏览器可继续读取快照或主动取消。参见[小说模式 · Writer 接口](./novel-mode.md#5-writer-接口)。

## 6. Agent 与模型代理

创作 Agent 由同一个工厂创建：

| Agent | 用途 | 调用方 |
| --- | --- | --- |
| `world-writer` | 续写、插章 | `novel.ts` → `handleChatStream` |
| `world-editor` | 整章与选段润色、剧情粘合、合并、拆分 | 同上 |
| `world-archivist` | 续写上下文压缩、背景总结 | 同上 |
| `world-setting-extractor` | 从正文提取模板、连接测试 | `extract-creation-template.ts` / `http.ts` → `provider.ts` |

- 开发环境（`NODE_ENV=development`）通过 Magpie 代理（`GROUP_CHAT_BASE_URL`、`GROUP_CHAT_API_KEY`）使用 `RequestContext` 提供的模型。缺省模型和当前的 `deepseek/deepseek-chat` 默认值都映射到旧版的 `cursor/auto`。生产环境由 Mastra 直连 `deepseek/deepseek-chat`（`DEEPSEEK_API_KEY`）。
- Writer 与 Editor 可在调用时挂载写作技法 toolset；不启用自动 Memory。固定提示词位于 `mastra-server/agents/novel-instructions.ts`。

**会话标识**：[`creationSessionId`](../../src/lib/creation/session.ts) 对 `[ownerId, roomId, purpose, characterId, model, config]` 做 SHA-256，生成 `world-<purpose>-<hash>`，供调用侧关联同一上下文。开发环境通过 `X-Magpie-Session` 请求头将标识传给代理。

## 7. 模板、预设与复制

- **预设模板**：`data/novels/template/*.json`，文件名就是模板 ID。同目录里的 TXT 是模板附带的正文，角色头像在 `public/creation/avatars`。每个角色都要有 `avatar`；任一模板无效时页面加载失败。
- **导入小说 / 模板派生**：作品页「导入小说」把 ≤2MB 的 TXT / Markdown 收录为独立小说作品（默认占位设定 + 本机 IndexedDB 正文），导入后直接打开作品。作品网格中的加号卡片创建空白小说并直接打开。预设模板页「使用模板」或「创建作品」派生/创建小说时写入本机空正文存档并记录 `sourceTemplateId`。作品右上角「设定」可手工改字段或点「从正文更新设定」调用 `POST /api/creation/templates/extract` 回填表单。
- **预设**：编辑器可把当前背景存为创作预设，或把单个角色存为角色预设，已选中的预设可以原地更新。套用创作预设时保留当前已填写的前置剧情。
- **复制设定**：用当前配置新建空白作品，不复制小说章节。

## 8. 验证

```sh
nr test
nr check
node_modules/.bin/tsc --noEmit --incremental false
```

`nr test` 包含 `src/lib/creation` 与 `src/app/agent/creation/_components/novel` 的测试。
