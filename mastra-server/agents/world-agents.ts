import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { Agent } from "@mastra/core/agent";
import type { RequestContext } from "@mastra/core/request-context";
import {
  extractTemplateInstructions,
  rewriteInstructions,
  summaryInstructions,
  writerInstructions,
} from "./novel-instructions";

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

function worldAgent(
  purpose: string,
  name: string,
  instructions = "按照本次提供的世界上下文完成纯文本生成。",
): Agent {
  return new Agent({
    id: `world-${purpose}`,
    name,
    instructions,
    model:
      process.env.NODE_ENV === "development" ? localWorldModel : deepSeekModel,
    maxRetries: 0,
  });
}

export const worldAgents = {
  actor: worldAgent("actor", "World NPC"),
  narrator: worldAgent("narrator", "World Narrator"),
  summary: worldAgent("summary", "World Summary"),
  writer: worldAgent("writer", "World Novel Writer", writerInstructions),
  editor: worldAgent("editor", "World Novel Editor", rewriteInstructions),
  archivist: worldAgent(
    "archivist",
    "World Novel Archivist",
    summaryInstructions,
  ),
  "setting-extractor": worldAgent(
    "setting-extractor",
    "World Setting Extractor",
    extractTemplateInstructions,
  ),
};

export type WorldAgentPurpose = keyof typeof worldAgents;
