import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { Agent } from "@mastra/core/agent";
import type { RequestContext } from "@mastra/core/request-context";

export type WorldAgentPurpose = "actor" | "narrator" | "summary" | "writer";

const deepSeekModel = "deepseek/deepseek-chat";

function localWorldModel({
  requestContext,
}: {
  requestContext: RequestContext;
}) {
  const model = requestContext.get("model");
  const sessionId = requestContext.get("sessionId") as string | undefined;
  // 当前内置模板和新建作品用 DeepSeek 默认值。开发环境沿用旧版的本地默认模型。
  const localModel =
    typeof model === "string" && model && model !== deepSeekModel
      ? model
      : "cursor/auto";

  return createOpenAICompatible({
    name: "world-proxy",
    baseURL: process.env.GROUP_CHAT_BASE_URL || "http://127.0.0.1:3425/v1",
    apiKey: process.env.GROUP_CHAT_API_KEY || "magpie",
    headers: sessionId ? { "X-Magpie-Session": sessionId } : undefined,
    fetch: (url, init) => {
      const body = JSON.parse(String(init?.body));
      const hasTools = Array.isArray(body.tools) && body.tools.length > 0;
      // 纯文本调用显式禁用上游工具，Writer 的写作技法保留 SDK 的工具设置。
      return fetch(url, {
        ...init,
        body: JSON.stringify(
          hasTools ? body : { ...body, tool_choice: "none" },
        ),
      });
    },
  }).chatModel(localModel);
}

function worldAgent(purpose: WorldAgentPurpose, name: string): Agent {
  return new Agent({
    id: `world-${purpose}`,
    name,
    // context.ts / novel model.ts 组装每次调用的角色指令；provider / novel 经 stream 传入。
    // 选人属于 schedule.ts。历史与摘要由 group-chat 存档，不启用自动 Memory。
    instructions: "按照本次提供的世界上下文完成纯文本生成。",
    model:
      process.env.NODE_ENV === "development" ? localWorldModel : deepSeekModel,
    maxRetries: 0,
  });
}

export const worldAgents = {
  actor: worldAgent("actor", "World NPC"),
  narrator: worldAgent("narrator", "World Narrator"),
  summary: worldAgent("summary", "World Summary"),
  writer: worldAgent("writer", "World Novel Writer"),
};
