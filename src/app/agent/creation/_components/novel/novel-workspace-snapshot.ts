import { z } from "zod";
import {
  backgroundSchema,
  defaultChapterTarget,
  isChapterTargetValid,
  maxNovelSummaryLength,
  maxNovelTitleLength,
  type Novel,
} from "./model";
import { normalizeSkillIds } from "./writing-skills";

export const maxWorkspaceSnapshotBytes = 16 * 1024 * 1024;

const chapterSnapshotSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().max(120),
  text: z.string(),
  brief: z.string().max(4000).optional(),
  targetWords: z.string().max(16).optional(),
});

const plannedChapterSnapshotSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().max(120),
  brief: z.string().max(4000),
});

const workspaceSnapshotSchema = z.object({
  format: z.literal("novel-workspace"),
  schemaVersion: z.literal(1),
  exportedAt: z.string().datetime(),
  novel: z.object({
    title: z.string().max(maxNovelTitleLength),
    style: z.string().max(4000),
    outline: z.string().max(20000),
    skills: z.array(z.string()).optional(),
    chapterGoal: z.string().max(8000).default(""),
    words: z.string().default(String(defaultChapterTarget)),
    chapters: z.array(chapterSnapshotSchema).max(10000),
    plannedChapters: z.array(plannedChapterSnapshotSchema).max(200).optional(),
    checkpoint: z
      .object({
        throughChapterId: z.string().min(1).max(120),
        summary: z.string().trim().min(1).max(maxNovelSummaryLength),
      })
      .optional(),
    background: z
      .union([
        backgroundSchema,
        z.object({
          format: z.literal("text"),
          summary: z.string().trim().min(1).max(maxNovelSummaryLength),
        }),
      ])
      .optional(),
  }),
});

export type NovelWorkspaceSnapshot = z.infer<typeof workspaceSnapshotSchema>;

export function exportNovelWorkspace(novel: Novel): string {
  const snapshot: NovelWorkspaceSnapshot = {
    format: "novel-workspace",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    novel: {
      title: novel.title,
      style: novel.style,
      outline: novel.outline,
      skills: novel.skills,
      chapterGoal: novel.chapterGoal,
      words: novel.words,
      chapters: novel.chapters.map(
        ({ id, title, text, brief, targetWords }) => ({
          id,
          title,
          text,
          ...(brief ? { brief } : {}),
          ...(targetWords ? { targetWords } : {}),
        }),
      ),
      ...(novel.plannedChapters?.length
        ? { plannedChapters: novel.plannedChapters }
        : {}),
      ...(novel.checkpoint ? { checkpoint: novel.checkpoint } : {}),
      ...(novel.background ? { background: novel.background } : {}),
    },
  };
  return JSON.stringify(snapshot, null, 2);
}

export function parseNovelWorkspace(rawText: string): Novel {
  if (new TextEncoder().encode(rawText).length > maxWorkspaceSnapshotBytes) {
    throw new Error("工作区备份文件不能超过 16 MB。");
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(
      "无法解析工作区备份，请确认选择的是有效的 .novel.json 文件。",
    );
  }
  const result = workspaceSnapshotSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error("工作区备份格式或版本不受支持。");
  }
  const source = result.data.novel;
  const seenIds = new Set<string>();
  const chapters = source.chapters.map((chapter) => {
    let id = chapter.id;
    while (seenIds.has(id)) id = crypto.randomUUID();
    seenIds.add(id);
    return { ...chapter, id };
  });
  const checkpoint =
    source.checkpoint &&
    chapters.some(
      (chapter) => chapter.id === source.checkpoint?.throughChapterId,
    )
      ? source.checkpoint
      : undefined;
  return {
    title: source.title,
    style: source.style,
    outline: source.outline,
    skills:
      source.skills === undefined
        ? undefined
        : normalizeSkillIds(source.skills),
    chapterGoal: source.chapterGoal,
    words: isChapterTargetValid(source.words)
      ? source.words
      : String(defaultChapterTarget),
    chapters,
    ...(source.plannedChapters?.length
      ? { plannedChapters: source.plannedChapters }
      : {}),
    checkpoint,
    background: source.background,
    updatedAt: Date.now(),
  };
}
