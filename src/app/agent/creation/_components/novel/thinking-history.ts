import { z } from "zod";
import {
  type NovelRunPhase,
  type NovelRunToolCall,
  novelRunPhase,
  novelRunToolCall,
} from "@/lib/creation/novel-run-contract";

const historyToolCall = novelRunToolCall.extend({
  // 历史只保留技法元数据，去掉长 instructions，避免撑爆存储。
  output: z.unknown().optional(),
});

export const thinkingHistoryEntrySchema = z.object({
  id: z.string().min(1),
  createdAt: z.number().int().positive(),
  task: z.enum(["chapter", "rewrite"]),
  label: z.string().min(1),
  status: z.enum(["completed", "failed", "cancelled"]),
  phase: novelRunPhase.optional(),
  tools: z.array(historyToolCall),
  /** 问：作者本次写作要求。 */
  question: z.string().optional(),
  /** 答：技法挂载与结果摘要（不含正文）。 */
  answer: z.string().optional(),
  error: z.string().nullable().optional(),
});

export type ThinkingHistoryEntry = z.infer<typeof thinkingHistoryEntrySchema>;

function trimToolOutput(output: unknown): unknown {
  if (!output || typeof output !== "object") return output;
  const record = output as Record<string, unknown>;
  if (!("instructions" in record)) return output;
  const { instructions: _instructions, ...rest } = record;
  return rest;
}

export function sanitizeThinkingTools(tools: NovelRunToolCall[]) {
  return tools.map((tool) => ({
    ...tool,
    output: trimToolOutput(tool.output),
  }));
}

function skillNamesFromTools(tools: NovelRunToolCall[]) {
  return tools
    .map((tool) => {
      const output = tool.output;
      if (output && typeof output === "object" && "name" in output) {
        const name = (output as { name?: unknown }).name;
        if (typeof name === "string" && name.trim()) return name;
      }
      const input = tool.input;
      if (input && typeof input === "object" && "skillId" in input) {
        const id = (input as { skillId?: unknown }).skillId;
        if (typeof id === "string" && id.trim()) return id;
      }
      return null;
    })
    .filter((name): name is string => Boolean(name))
    .filter((name, index, list) => list.indexOf(name) === index);
}

export function thinkingHistoryAnswer({
  tools,
  status,
}: {
  tools: NovelRunToolCall[];
  status: ThinkingHistoryEntry["status"];
}) {
  const skills = skillNamesFromTools(tools);
  const skillPart = skills.length
    ? `已挂载技法：${skills.join("、")}`
    : "未挂载技法";
  const statusPart =
    status === "completed"
      ? "撰写完成"
      : status === "cancelled"
        ? "已停止"
        : "生成失败";
  return `${skillPart}；${statusPart}`;
}

export function clearLegacyThinkingHistory(
  roomKey: string,
  storage: Pick<Storage, "removeItem"> = window.localStorage,
) {
  try {
    storage.removeItem(`novel-thinking-history:v1:${roomKey}`);
  } catch {
    // ignore storage errors
  }
}

export function thinkingHistoryLabel({
  task,
  chapterTitle,
  isPassage,
}: {
  task: "chapter" | "rewrite";
  chapterTitle?: string;
  isPassage?: boolean;
}) {
  if (task === "chapter") return chapterTitle?.trim() || "续写章节";
  if (isPassage)
    return chapterTitle ? `${chapterTitle} · 段落润色` : "段落润色";
  return chapterTitle ? `${chapterTitle} · 整章润色` : "整章润色";
}

export function thinkingHistoryPhase(
  entry: Pick<ThinkingHistoryEntry, "phase" | "tools" | "status">,
): NovelRunPhase {
  if (entry.phase) return entry.phase;
  if (entry.tools.length) return "writing";
  return entry.status === "completed" ? "writing" : "preparing";
}
