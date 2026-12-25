import { handleChatStream } from "@mastra/ai-sdk";
import type { Mastra } from "@mastra/core/mastra";
import { RequestContext } from "@mastra/core/request-context";
import { z } from "zod";
import type { UserRole } from "@/lib/auth-users/roles";
import {
  CreationError,
  type CreationRoom,
  idSchema,
  resolveCreationModel,
} from "@/lib/creation/model";
import {
  maxNovelPromptLength,
  novelTaskSchema,
} from "@/lib/creation/novel-contract";
import { providerError } from "@/lib/creation/provider";
import { creationSessionId } from "@/lib/creation/session";
import { novelFingerprintSchema } from "@/lib/novel-quota/fingerprint";
import { isNovelQuotaExempt } from "@/lib/novel-quota/limits";
import { NovelQuotaError, type NovelQuotaStore } from "~/server/db/novel-quota";
import { novelConversationMessages } from "./novel-conversation";
import type {
  NovelRunPhase,
  NovelRunStatus,
  NovelRunToolCall,
} from "./novel-run-contract";
import { type NovelRunStore, novelRunTimeoutMs } from "./novel-run-store";
import {
  createNovelWritingTools,
  skillPoolFromPrompt,
  writingToolScopeForTask,
} from "./novel-writing-tools";
import type { CreationStore } from "./store";

const keySchema = z.object({ roomId: idSchema, runId: z.uuid() });
const inputSchema = keySchema.extend({
  prompt: z.string().trim().min(1).max(maxNovelPromptLength),
  task: novelTaskSchema,
  version: z.number().int().nonnegative(),
  fingerprint: novelFingerprintSchema.optional(),
});

const agentByTask = {
  chapter: "writer",
  summary: "archivist",
  rewrite: "editor",
} as const;

const snapshotIntervalMs = 1800;
const connectionEnded = "连接提前结束或没有生成内容。已收到的正文仍可编辑。";

type NovelRunKey = Parameters<NovelRunStore["read"]>[0];
const runtime = globalThis as typeof globalThis & {
  novelActiveRuns?: Map<string, AbortController>;
};
runtime.novelActiveRuns ??= new Map<string, AbortController>();
const activeNovelRuns = runtime.novelActiveRuns;

function novelRunKeyId(key: NovelRunKey) {
  return key.join("\0");
}

function abortNovelRun(key: NovelRunKey) {
  activeNovelRuns.get(novelRunKeyId(key))?.abort();
}

function snapshotTools(tools: NovelRunToolCall[]) {
  return tools.length ? tools : undefined;
}

async function generateNovel(
  mastra: Mastra,
  room: CreationRoom,
  { prompt, task }: z.infer<typeof inputSchema>,
  runs: NovelRunStore,
  key: NovelRunKey,
  billing?: { fingerprint: string; quota: NovelQuotaStore },
) {
  if ((await runs.read(key))?.status !== "running") return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), novelRunTimeoutMs);
  const { signal } = controller;
  activeNovelRuns.set(novelRunKeyId(key), controller);
  let stepText = "";
  let committedText = "";
  let text = "";
  let tools: NovelRunToolCall[] = [];
  let phase: NovelRunPhase = "preparing";
  let publishedText = "";
  let publishedMeta = "";
  let pending: Promise<void> | undefined;
  let result: NovelRunStatus = {
    status: "failed",
    text: "",
    incomplete: true,
    error: connectionEnded,
  };

  function visibleText() {
    return stepText.trim() ? stepText : committedText;
  }

  function currentPhase(): NovelRunPhase {
    if (visibleText().trim()) return "writing";
    if (tools.length) return "applying_skills";
    return "preparing";
  }

  function publish(force = false) {
    if (pending || signal.aborted) return;
    text = visibleText();
    phase = currentPhase();
    const metaKey = JSON.stringify({ tools, phase });
    if (!force && text === publishedText && metaKey === publishedMeta) return;
    const snapshotText = text;
    const snapshotPhase = phase;
    const toolsSnapshot = tools.map((item) => ({ ...item }));
    pending = (async () => {
      const active = await runs.write(key, {
        status: "running",
        text: snapshotText,
        incomplete: false,
        error: null,
        tools: snapshotTools(toolsSnapshot),
        phase: snapshotPhase,
      });
      if (active) {
        publishedText = snapshotText;
        publishedMeta = metaKey;
      } else controller.abort();
    })()
      .catch((error) => console.error("Novel progress write failed", error))
      .finally(() => {
        pending = undefined;
      });
  }

  function upsertTool(next: NovelRunToolCall) {
    const index = tools.findIndex((item) => item.id === next.id);
    if (index >= 0) tools[index] = { ...tools[index], ...next };
    else tools = [...tools, next];
    // 工具前的旁白不算正文：丢弃当前 step 已流出的说明文字。
    if (stepText.trim()) {
      stepText = "";
      text = visibleText();
    }
    publish(true);
  }

  const interval = setInterval(() => publish(), snapshotIntervalMs);
  try {
    const model = resolveCreationModel(room.config);
    const requestContext = new RequestContext();
    requestContext.set("model", model);
    const agent = agentByTask[task];
    requestContext.set("sessionId", creationSessionId(room, agent, model));
    const toolScope = writingToolScopeForTask(task);
    const skillPool =
      toolScope == null ? undefined : skillPoolFromPrompt(prompt);
    const writingTools =
      toolScope == null
        ? undefined
        : createNovelWritingTools(skillPool, toolScope);
    const toolSteps = writingTools
      ? Math.max(4, Math.min(8, (skillPool?.length ?? 0) + 2))
      : 1;
    const stream = await handleChatStream({
      mastra,
      agentId: `world-${agent}`,
      params: {
        messages: novelConversationMessages(prompt, task).map(
          ({ role, content }) => ({
            id: crypto.randomUUID(),
            role,
            parts: [{ type: "text", text: content }],
          }),
        ),
        requestContext,
        abortSignal: signal,
        ...(writingTools
          ? {
              toolsets: { writing: writingTools },
              toolChoice: "auto" as const,
              maxSteps: toolSteps,
            }
          : {
              activeTools: [],
              toolChoice: "none" as const,
              maxSteps: 1,
            }),
        modelSettings: { maxOutputTokens: 8192, maxRetries: 0 },
      },
    });
    const reader = stream.getReader();
    const cancelReader = () => void reader.cancel().catch(() => {});
    signal.addEventListener("abort", cancelReader, { once: true });
    try {
      signal.throwIfAborted();
      let finish: { incomplete: boolean } | undefined;
      let sawStep = false;
      publish(true);
      while (!signal.aborted) {
        const { value: event, done } = await reader.read();
        if (done || !event) break;
        if (event.type === "start-step") {
          if (sawStep && stepText.trim()) committedText = stepText;
          stepText = "";
          sawStep = true;
          text = visibleText();
          publish(true);
        } else if (event.type === "finish-step") {
          if (stepText.trim()) committedText = stepText;
          text = visibleText();
          publish(true);
        } else if (event.type === "text-delta") {
          const first = !visibleText().trim();
          stepText += event.delta;
          text = visibleText();
          if (first) publish(true);
        } else if (event.type === "tool-input-start") {
          upsertTool({
            id: event.toolCallId,
            name: event.toolName,
            state: "calling",
          });
        } else if (event.type === "tool-input-available") {
          upsertTool({
            id: event.toolCallId,
            name: event.toolName,
            state: "calling",
            input: event.input,
          });
        } else if (event.type === "tool-input-error") {
          upsertTool({
            id: event.toolCallId,
            name: event.toolName,
            state: "error",
            input: event.input,
            errorText: event.errorText,
          });
        } else if (event.type === "tool-output-available") {
          upsertTool({
            id: event.toolCallId,
            name:
              tools.find((item) => item.id === event.toolCallId)?.name ||
              "tool",
            state: "done",
            output: event.output,
            errorText: null,
          });
        } else if (event.type === "tool-output-error") {
          upsertTool({
            id: event.toolCallId,
            name:
              tools.find((item) => item.id === event.toolCallId)?.name ||
              "tool",
            state: "error",
            errorText: event.errorText,
          });
        } else if (event.type === "finish") {
          finish = {
            incomplete: Boolean(
              event.finishReason && event.finishReason !== "stop",
            ),
          };
        } else if (event.type === "error") {
          result.error = event.errorText || connectionEnded;
          break;
        } else if (event.type === "abort") {
          break;
        }
      }
      text = visibleText();
      if (
        finish &&
        !signal.aborted &&
        text.trim() &&
        result.error === connectionEnded
      )
        result = {
          status: "completed",
          text,
          ...finish,
          error: null,
          tools: snapshotTools(tools),
        };
    } finally {
      signal.removeEventListener("abort", cancelReader);
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  } catch (error) {
    if (!signal.aborted) {
      result.error =
        error &&
        typeof error === "object" &&
        "statusCode" in error &&
        error.statusCode === 413
          ? "HTTP 413"
          : providerError(error).message;
    }
  } finally {
    clearTimeout(timer);
    clearInterval(interval);
    activeNovelRuns.delete(novelRunKeyId(key));
    await pending;
    await runs.write(key, {
      ...result,
      text,
      tools: snapshotTools(tools),
    });
    if (billing) {
      try {
        await billing.quota.addOutput(billing.fingerprint, text.length);
      } catch (error) {
        console.error("Novel quota output write failed", error);
      }
    }
  }
}

export function createNovelHandlers({
  getUser,
  getRole,
  store,
  mastra,
  runs,
  schedule,
  quota,
}: {
  getUser: () => Promise<string | null>;
  getRole: (userId: string) => Promise<UserRole | null>;
  store: Pick<CreationStore, "get">;
  mastra: Mastra;
  runs: NovelRunStore;
  schedule: (work: () => Promise<void>) => void;
  quota: NovelQuotaStore;
}) {
  return async function handle(request: Request) {
    const ownerId = await getUser();
    if (!ownerId) return Response.json({ error: "请先登录" }, { status: 401 });
    const url = new URL(request.url);
    if (
      request.method !== "GET" &&
      request.headers.get("origin") !== url.origin
    )
      return Response.json({ error: "请求来源不被允许" }, { status: 403 });
    try {
      if (request.method === "POST") {
        const input = inputSchema.parse(await request.json());
        const { roomId, runId, version } = input;
        const key: Parameters<NovelRunStore["read"]>[0] = [
          ownerId,
          roomId,
          runId,
        ];
        // A retry must find the accepted run even if the room has since changed.
        if (await runs.read(key)) return new Response(null, { status: 202 });
        const room = await store.get(ownerId, roomId);
        if (room.kind !== "novel")
          throw new CreationError(
            "wrong_world_kind",
            "请在小说存档中创作章节",
            409,
          );
        if (room.status === "ended")
          throw new CreationError("ended", "小说已结束", 409);
        if (room.version !== version)
          throw new CreationError(
            "stale_world",
            "世界设定已变更，请刷新后重试。",
            409,
          );
        const role = await getRole(ownerId);
        const quotaExempt = isNovelQuotaExempt(role);
        if (!quotaExempt && !input.fingerprint) {
          throw new CreationError(
            "quota_fingerprint_required",
            "缺少浏览器标识，无法校验创作额度",
            400,
          );
        }
        if (!(await runs.create(key)))
          return new Response(null, { status: 202 });
        const billing =
          quotaExempt || !input.fingerprint
            ? undefined
            : { fingerprint: input.fingerprint, quota };
        if (billing) {
          try {
            await quota.reserveInput(billing.fingerprint, input.prompt.length);
          } catch (error) {
            const message =
              error instanceof NovelQuotaError
                ? error.message
                : "今日创作额度校验失败，请稍后重试。";
            await runs.write(key, {
              status: "failed",
              text: "",
              incomplete: true,
              error: message,
            });
            throw error;
          }
        }
        schedule(() => generateNovel(mastra, room, input, runs, key, billing));
        return new Response(null, { status: 202 });
      }
      const { roomId, runId } = keySchema.parse(
        Object.fromEntries(url.searchParams),
      );
      const rawOffset = url.searchParams.get("offset");
      const parsedOffset =
        rawOffset !== null && /^\d+$/.test(rawOffset)
          ? Number(rawOffset)
          : undefined;
      const rawTail = url.searchParams.get("tail");
      const key: Parameters<NovelRunStore["read"]>[0] = [
        ownerId,
        roomId,
        runId,
      ];
      if (request.method === "DELETE") {
        const room = await store.get(ownerId, roomId);
        if (room.kind !== "novel")
          throw new CreationError(
            "wrong_world_kind",
            "请在小说存档中创作章节",
            409,
          );
        abortNovelRun(key);
        await runs.cancel(key);
      }
      const run = await runs.read(key);
      if (!run) {
        return Response.json(
          { error: "找不到这次生成，或结果已过期。" },
          { status: 404 },
        );
      }
      const canDelta =
        request.method === "GET" &&
        parsedOffset !== undefined &&
        parsedOffset > 0 &&
        parsedOffset <= run.text.length &&
        rawTail !== null &&
        rawTail.length >= Math.min(16, parsedOffset) &&
        rawTail.length <= parsedOffset &&
        run.text.slice(parsedOffset - rawTail.length, parsedOffset) === rawTail;
      const payload = canDelta
        ? {
            ...run,
            text: "",
            offset: parsedOffset,
            delta: run.text.slice(parsedOffset),
          }
        : run;
      return Response.json(payload, {
        headers: { "Cache-Control": "private, no-store" },
      });
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError)
        return Response.json(
          { error: "小说请求格式无效或上下文过长" },
          { status: 400 },
        );
      if (error instanceof NovelQuotaError)
        return Response.json(
          { error: error.message },
          { status: error.status },
        );
      if (error instanceof CreationError)
        return Response.json(
          { error: error.message },
          { status: error.status },
        );
      console.error("Novel run storage failed", error);
      return Response.json(
        { error: "小说任务暂时无法读取，请稍后重试。" },
        { status: 503 },
      );
    }
  };
}
