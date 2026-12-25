import { z } from "zod";
import { type CreationConfig, CreationError } from "./model";
import type { Complete } from "./provider";

export const chapterReviewInputSchema = z.object({
  chapter: z.object({
    number: z.number().int().min(1).max(10000),
    title: z.string().trim().min(1).max(120),
    text: z.string().trim().min(1).max(40000),
  }),
  style: z.string().max(4000).default(""),
  outline: z.string().max(20000).default(""),
  checkpointSummary: z.string().max(20000).optional(),
  previousChapter: z
    .object({
      title: z.string().max(120),
      ending: z.string().max(4000),
    })
    .optional(),
});

export type ChapterReviewInput = z.infer<typeof chapterReviewInputSchema>;

const reviewCategorySchema = z.enum([
  "continuity",
  "character",
  "pov",
  "pacing",
  "prose",
]);
const reviewSeveritySchema = z.enum(["high", "medium", "low"]);

const rawReviewSchema = z.object({
  summary: z.string().trim().max(500).default(""),
  issues: z
    .array(
      z.object({
        category: reviewCategorySchema.default("continuity"),
        severity: reviewSeveritySchema.default("medium"),
        quote: z.string().trim().max(300).default(""),
        problem: z.string().trim().min(1).max(500),
        suggestion: z.string().trim().min(1).max(500),
      }),
    )
    .max(12)
    .default([]),
});

export type ChapterReviewIssue = z.infer<
  typeof rawReviewSchema
>["issues"][number] & {
  id: string;
};

export type ChapterReviewReport = {
  summary: string;
  issues: ChapterReviewIssue[];
};

function stripJsonFence(text: string) {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

export function parseChapterReview(rawText: string): ChapterReviewReport {
  let json: unknown;
  try {
    json = JSON.parse(stripJsonFence(rawText));
  } catch {
    throw new CreationError(
      "invalid_review",
      "模型未返回有效的审稿体检 JSON，请重试。",
      502,
    );
  }
  const parsed = rawReviewSchema.safeParse(json);
  if (!parsed.success) {
    throw new CreationError(
      "invalid_review",
      "审稿体检结果格式无效，请重试。",
      502,
    );
  }
  return {
    summary: parsed.data.summary,
    issues: parsed.data.issues.map((issue, index) => ({
      ...issue,
      id: `issue-${index + 1}`,
    })),
  };
}

export async function reviewNovelChapter(
  config: CreationConfig,
  input: ChapterReviewInput,
  complete: Complete,
  signal: AbortSignal,
): Promise<ChapterReviewReport> {
  const payload = chapterReviewInputSchema.parse(input);
  const model =
    config.characters.find((character) => character.enabled)?.model ||
    config.characters[0].model;
  const result = await complete({
    purpose: "editor",
    model,
    signal,
    maxCharacters: 6_000,
    timeoutMs: 120_000,
    idleTimeoutMs: 90_000,
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          task: "review-chapter",
          instructions:
            '作为小说审稿编辑，只读检查本章正文是否存在：1) continuity（时间线、地点、物件与前文矛盾）；2) character（人物动机突兀、知情范围穿帮，即说出或知道不该知道的秘密）；3) pov（人称与叙述视角漂移）；4) pacing（节奏拖沓、重复交代或转折过快）；5) prose（解说腔、AI套话或对白僵硬）。不要改写整章，只输出一个无代码围栏的合法 JSON 对象：{"summary":"总体评价（50-150字）","issues":[{"category":"continuity|character|pov|pacing|prose","severity":"high|medium|low","quote":"原文相关短句（可空）","problem":"具体问题","suggestion":"可直接发给润色工具的修改指令"}]}。若没有明显问题，issues 返回空数组。',
          world: config,
          novel: { style: payload.style, outline: payload.outline },
          checkpointSummary: payload.checkpointSummary || undefined,
          previousChapter: payload.previousChapter,
          targetChapter: payload.chapter,
        }),
      },
    ],
  });
  return parseChapterReview(result.text);
}
