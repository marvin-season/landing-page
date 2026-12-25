# Mastra Server

本目录为项目的 [Mastra](https://mastra.ai/) 服务端配置与逻辑，用于 Agent 管理与对话。

## 结构

| 路径 | 说明 |
|------|------|
| `index.ts` | Mastra 实例：注册 agents、storage、logger、observability |
| `constant.ts` | 默认 agent ID、resource ID，以及 `AgentConstant` 的 re-export |
| `storage/` | LibSQL 存储（本地 `file:./db/mastra.db`，无 DB 时可用内存） |
| `agents/` | Agent 定义（如 `general-agent`） |
| `tools/` | 工具：weather、email、stock 等 |
| `lib/` | 工具函数（如请求参数解析 `resolve.ts`） |

## 使用方式

- **Chat API**：`src/app/api/chat/route.ts` 使用 `handleChatStream` 与 `mastra` 处理流式对话
- **创作（小说）**：`/api/novel` 按任务调用 `writer`、`editor` 或 `archivist`；`setting-extractor` 用于从正文提取模板与连接测试（经 `src/lib/group-chat/provider.ts`）。固定提示词位于 `agents/novel-instructions.ts`，多轮消息由调用方传入，续写和润色可挂载写作技法 toolset，不启用自动 Memory。开发环境走本地 Magpie 代理，生产环境直连 `deepseek/deepseek-chat`，详见[创作模块运行架构](../docs/open-world/architecture.md)。
- **Thread**：`server/thread/index.ts` 通过 `mastra` 获取 agent memory，用于会话/线程

## 别名

`tsconfig` 的 `~/*` 指向仓库根目录，引用示例：`~/mastra-server`、`~/mastra-server/constant`。
