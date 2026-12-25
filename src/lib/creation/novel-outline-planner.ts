import { z } from "zod";
import { type CreationConfig, CreationError } from "./model";
import type { Complete } from "./provider";

export const planOutlineInputSchema = z.object({
  outline: z.string().max(20000).default(""),
  style: z.string().max(4000).default(""),
  checkpointSummary: z.string().max(20000).optional(),
  recentChapters: z
    .array(
      z.object({
        title: z.string().max(120),
        excerpt: z.string().max(6000),
      }),
    )
    .max(6)
    .default([]),
  existingPlans: z
    .array(
      z.object({
        title: z.string().max(120),
        brief: z.string().max(2000),
      }),
    )
    .max(20)
    .default([]),
  count: z.number().int().min(1).max(6).default(3),
  nextChapterNumber: z.number().int().min(1).max(10000).default(1),
  requirements: z.string().max(2000).default(""),
});

export type PlanOutlineInput = z.infer<typeof planOutlineInputSchema>;

const rawOutlineSchema = z.object({
  chapters: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(80),
        brief: z.string().trim().min(1).max(1200),
      }),
    )
    .min(1)
    .max(6),
});

export type PlannedOutlineItem = {
  id: string;
  title: string;
  brief: string;
};

function stripJsonFence(text: string) {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

export function parsePlannedOutline(rawText: string): PlannedOutlineItem[] {
  let json: unknown;
  try {
    json = JSON.parse(stripJsonFence(rawText));
  } catch {
    throw new CreationError(
      "invalid_outline",
      "模型未返回有效的分章细纲 JSON，请重试。",
      502,
    );
  }
  const parsed = rawOutlineSchema.safeParse(json);
  if (!parsed.success) {
    throw new CreationError(
      "invalid_outline",
      "分章细纲格式无效，请重试。",
      502,
    );
  }
  return parsed.data.chapters.map((chapter) => ({
    id: crypto.randomUUID(),
    title: chapter.title,
    brief: chapter.brief,
  }));
}

export async function generatePlannedOutline(
  config: CreationConfig,
  input: PlanOutlineInput,
  complete: Complete,
  signal: AbortSignal,
): Promise<PlannedOutlineItem[]> {
  const payload = planOutlineInputSchema.parse(input);
  const model =
    config.characters.find((character) => character.enabled)?.model ||
    config.characters[0].model;
  const result = await complete({
    purpose: "setting-extractor",
    model,
    signal,
    maxCharacters: 6_000,
    timeoutMs: 120_000,
    idleTimeoutMs: 90_000,
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          task: "plan-chapter-outline",
          instructions: `根据世界设定、总大纲和已写进展，规划接下来的 ${payload.count} 章分章细纲（从第 ${payload.nextChapterNumber} 章起）。只输出一个 JSON 对象，不要代码围栏或说明：{"chapters":[{"title":"第N章 简短章名","brief":"本章核心冲突、关键场景、人物选择与章末悬念（100-300字）"}]}。每章必须有明确推进与新变化，紧扣既有伏笔与人物动机，不提前剧透完结结局。`,
          world: config,
          novel: { style: payload.style, outline: payload.outline },
          checkpointSummary: payload.checkpointSummary || undefined,
          recentChapters: payload.recentChapters,
          existingPlans: payload.existingPlans,
          requirements: payload.requirements.trim() || undefined,
        }),
      },
    ],
  });
  return parsePlannedOutline(result.text);
}
