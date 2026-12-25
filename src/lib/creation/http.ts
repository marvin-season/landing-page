import { z } from "zod";
import type { UserRole } from "@/lib/auth-users/roles";
import { isNovelQuotaExempt } from "@/lib/novel-quota/limits";
import { NovelQuotaError, type NovelQuotaStore } from "~/server/db/novel-quota";
import { allocateTemplateId } from "./creation-template-model";
import {
  loadCreationTemplates,
  saveCreationTemplate,
} from "./creation-templates";
import {
  extractCreationTemplateFromNovel,
  extractTemplateInputSchema,
  saveTemplateInputSchema,
  templateToFile,
} from "./extract-creation-template";
import { CreationError, type CreationRoom, idSchema } from "./model";
import {
  chapterReviewInputSchema,
  reviewNovelChapter,
} from "./novel-chapter-review";
import {
  generatePlannedOutline,
  planOutlineInputSchema,
} from "./novel-outline-planner";
import type { Complete } from "./provider";
import type { CreationStore } from "./store";
import {
  storyBibleSyncInputSchema,
  suggestStoryBibleUpdates,
} from "./story-bible-sync";

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

function view(room: CreationRoom): CreationRoom {
  return {
    id: room.id,
    ownerId: room.ownerId,
    kind: room.kind,
    status: room.status,
    config: room.config,
    ...(room.sourceTemplateId
      ? { sourceTemplateId: room.sourceTemplateId }
      : {}),
    version: room.version,
    snapshots: room.snapshots,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

async function body(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new CreationError("invalid_body", "请求必须为 JSON");
  const reader = request.body?.getReader();
  if (!reader) throw new CreationError("invalid_body", "请求内容为空");
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 6 * 1024 * 1024)
        throw new CreationError("too_large", "内容超过 6MB，请缩减备份", 413);
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function createCreationHandlers({
  store,
  complete,
  getUser,
  models,
  getRole,
  quota,
}: {
  store: CreationStore;
  complete: Complete;
  getUser: () => Promise<string | null>;
  models: () => Promise<string[]>;
  getRole?: (userId: string) => Promise<UserRole | null>;
  quota?: NovelQuotaStore;
}) {
  async function withNovelQuota<T>(
    ownerId: string,
    fingerprint: string | undefined,
    inputChars: number,
    run: () => Promise<{ result: T; outputChars: number }>,
  ): Promise<T> {
    if (!getRole || !quota) {
      return (await run()).result;
    }
    const role = await getRole(ownerId);
    const quotaExempt = isNovelQuotaExempt(role);
    if (!quotaExempt && !fingerprint) {
      throw new CreationError(
        "quota_fingerprint_required",
        "缺少浏览器标识，无法校验创作额度",
        400,
      );
    }
    const billingFingerprint =
      quotaExempt || !fingerprint ? undefined : fingerprint;
    if (billingFingerprint) {
      await quota.reserveInput(billingFingerprint, inputChars);
    }
    const { result, outputChars } = await run();
    if (billingFingerprint && outputChars > 0) {
      try {
        await quota.addOutput(billingFingerprint, outputChars);
      } catch (error) {
        console.error("Creation quota output write failed", error);
      }
    }
    return result;
  }

  return async function handle(request: Request, path: string[]) {
    const requestId = crypto.randomUUID();
    try {
      const ownerId = await getUser();
      if (!ownerId) throw new CreationError("unauthorized", "请先登录", 401);
      if (
        request.method !== "GET" &&
        request.headers.get("origin") !== new URL(request.url).origin
      )
        throw new CreationError("forbidden", "请求来源不被允许", 403);
      const [area, id, action] = path;
      if (path.length > 3)
        throw new CreationError("not_found", "接口不存在", 404);
      if (area === "models" && request.method === "GET")
        return json({ models: await models() });
      if (area === "connection" && request.method === "POST") {
        const input = z
          .object({ model: z.string().min(1).max(160) })
          .parse(await body(request));
        const result = await complete({
          model: input.model,
          signal: request.signal,
          maxCharacters: 100,
          messages: [
            {
              role: "system",
              content: "Only reply OK. Do not use tools or access files.",
            },
            { role: "user", content: "Connection test." },
          ],
        });
        return json({ ok: true, usage: result.usage ?? null });
      }
      if (area === "presets") {
        if (id) idSchema.parse(id);
        if (request.method === "GET" && !id)
          return json({ presets: await store.presets(ownerId) });
        if (request.method === "POST" || request.method === "PATCH")
          return json({
            preset: await store.savePreset(ownerId, await body(request), id),
          });
        if (request.method === "DELETE" && id) {
          await store.removePreset(ownerId, id);
          return json({ ok: true });
        }
      }
      if (area === "templates") {
        if (request.method === "GET" && !id)
          return json({ templates: loadCreationTemplates() });
        if (id === "extract" && request.method === "POST") {
          const input = extractTemplateInputSchema.parse(await body(request));
          const template = await extractCreationTemplateFromNovel(
            input,
            complete,
            request.signal,
          );
          return json({ template, file: templateToFile(template) });
        }
        if (!id && request.method === "POST") {
          const input = saveTemplateInputSchema.parse(await body(request));
          const saved = saveCreationTemplate({
            id: input.id ?? allocateTemplateId(input.config.title),
            description: input.description,
            details: input.details,
            gradient: input.gradient,
            kind: "novel",
            config: input.config,
            sourceRoomId: input.sourceRoomId,
          });
          return json(
            {
              ...saved,
              template: loadCreationTemplates().find(
                (template) => template.id === saved.id,
              ),
            },
            201,
          );
        }
        throw new CreationError("method_not_allowed", "不支持此操作", 405);
      }
      if (area !== "rooms")
        throw new CreationError("not_found", "接口不存在", 404);
      if (!id && request.method === "GET")
        return json({ rooms: await store.list(ownerId) });
      if (!id && request.method === "POST") {
        return json(
          { room: view(await store.create(ownerId, await body(request))) },
          201,
        );
      }
      idSchema.parse(id);
      if (request.method === "GET") {
        if (action) throw new CreationError("not_found", "接口不存在", 404);
        const room = await store.get(ownerId, id);
        return json({ room: view(room) });
      }
      if (request.method === "DELETE" && !action) {
        await store.remove(ownerId, id);
        return json({ ok: true });
      }
      if (request.method === "POST" && action === "sync-settings") {
        const room = await store.get(ownerId, id);
        if (room.kind !== "novel")
          throw new CreationError(
            "wrong_world_kind",
            "请在小说存档中使用设定同步",
            409,
          );
        if (room.status === "ended")
          throw new CreationError("ended", "小说已结束", 409);
        const input = storyBibleSyncInputSchema.parse(await body(request));
        const inputChars = JSON.stringify({
          config: room.config,
          chapters: input.chapters,
          checkpointSummary: input.checkpointSummary,
        }).length;
        const suggestion = await withNovelQuota(
          ownerId,
          input.fingerprint,
          inputChars,
          async () => {
            const result = await suggestStoryBibleUpdates(
              room.config,
              input,
              complete,
              request.signal,
            );
            return { result, outputChars: JSON.stringify(result).length };
          },
        );
        return json({ suggestion });
      }
      if (request.method === "POST" && action === "plan-outline") {
        const room = await store.get(ownerId, id);
        if (room.kind !== "novel")
          throw new CreationError(
            "wrong_world_kind",
            "请在小说存档中规划细纲",
            409,
          );
        if (room.status === "ended")
          throw new CreationError("ended", "小说已结束", 409);
        const input = planOutlineInputSchema.parse(await body(request));
        const inputChars = JSON.stringify({
          config: room.config,
          outline: input.outline,
          style: input.style,
          checkpointSummary: input.checkpointSummary,
          recentChapters: input.recentChapters,
          existingPlans: input.existingPlans,
          requirements: input.requirements,
        }).length;
        const chapters = await withNovelQuota(
          ownerId,
          input.fingerprint,
          inputChars,
          async () => {
            const result = await generatePlannedOutline(
              room.config,
              input,
              complete,
              request.signal,
            );
            return { result, outputChars: JSON.stringify(result).length };
          },
        );
        return json({ chapters });
      }
      if (request.method === "POST" && action === "review-chapter") {
        const room = await store.get(ownerId, id);
        if (room.kind !== "novel")
          throw new CreationError(
            "wrong_world_kind",
            "请在小说存档中使用审稿体检",
            409,
          );
        if (room.status === "ended")
          throw new CreationError("ended", "小说已结束", 409);
        const input = chapterReviewInputSchema.parse(await body(request));
        const inputChars = JSON.stringify({
          config: room.config,
          chapter: input.chapter,
          style: input.style,
          outline: input.outline,
          checkpointSummary: input.checkpointSummary,
          previousChapter: input.previousChapter,
        }).length;
        const report = await withNovelQuota(
          ownerId,
          input.fingerprint,
          inputChars,
          async () => {
            const result = await reviewNovelChapter(
              room.config,
              input,
              complete,
              request.signal,
            );
            return { result, outputChars: JSON.stringify(result).length };
          },
        );
        return json({ report });
      }
      if (request.method === "PATCH" && !action) {
        const input = z
          .discriminatedUnion("action", [
            z.object({
              action: z.literal("configure"),
              config: z.unknown(),
              expectedVersion: z.number().int().positive(),
            }),
            z.object({
              action: z.literal("rename"),
              title: z.string().trim().min(1).max(60),
            }),
            z.object({ action: z.literal("end") }),
            z.object({ action: z.literal("reopen") }),
          ])
          .parse(await body(request));
        if (input.action === "configure")
          return json({
            room: view(
              await store.update(
                ownerId,
                id,
                input.config,
                input.expectedVersion,
              ),
            ),
          });
        if (input.action === "rename")
          return json({
            room: view(await store.rename(ownerId, id, input.title)),
          });
        if (input.action === "reopen")
          return json({ room: view(await store.reopen(ownerId, id)) });
        return json({ room: view(await store.end(ownerId, id)) });
      }
      throw new CreationError("method_not_allowed", "不支持此操作", 405);
    } catch (error) {
      if (error instanceof z.ZodError)
        return json(
          {
            error: error.issues[0]?.message || "输入无效",
            code: "invalid_input",
            requestId,
          },
          400,
        );
      if (error instanceof SyntaxError)
        return json(
          { error: "JSON 格式无效", code: "invalid_input", requestId },
          400,
        );
      if (error instanceof NovelQuotaError)
        return json(
          { error: error.message, code: "quota_exceeded", requestId },
          error.status,
        );
      const failure =
        error instanceof CreationError
          ? error
          : new CreationError(
              "storage_unavailable",
              "存档读取或保存失败，请检查数据库配置",
              503,
            );
      return json(
        { error: failure.message, code: failure.code, requestId },
        failure.status,
      );
    }
  };
}
