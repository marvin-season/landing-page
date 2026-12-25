import { z } from "zod";
import { type CreationConfig, configSchema } from "@/lib/creation/model";
import {
  defaultChapterTarget,
  maxChapterLength,
  maxNovelPromptLength,
  maxNovelSummaryLength,
  maxNovelTitleLength,
  minChapterTarget,
  type NovelTask,
  novelTaskSchema,
} from "@/lib/creation/novel-contract";
import type { RewriteTurn } from "@/lib/creation/novel-conversation";
import {
  type ChapterTextRange,
  replaceTextRange,
  splitChapterText,
} from "./chapter-text";
import {
  selectedWritingSkillIds,
  type WritingSkillScope,
  writingSkillCatalogField,
  writingSkillsField,
} from "./writing-skills";

export {
  defaultChapterTarget,
  maxChapterLength,
  maxNovelPromptLength,
  maxNovelSummaryLength,
  maxNovelTitleLength,
  minChapterTarget,
  type NovelTask,
  novelTaskSchema,
};

export type Chapter = {
  id: string;
  title: string;
  text: string;
  brief?: string;
  targetWords?: string;
};
export type PlannedChapter = {
  id: string;
  title: string;
  brief: string;
};

export function isChapterTargetValid(value: string) {
  const target = Number(value);
  return (
    /^\d+$/.test(value) &&
    target >= minChapterTarget &&
    target <= maxChapterLength
  );
}

export const backgroundSchema = z.object({
  format: z.literal("novel-background"),
  schemaVersion: z.literal(1),
  source: z.object({
    title: z.string().trim().min(1).max(maxNovelTitleLength),
    chapterCount: z.number().int().min(1).max(10000),
    throughChapterId: z.string().min(1).max(100),
  }),
  createdAt: z.string().datetime(),
  world: configSchema,
  summary: z.string().trim().min(1).max(maxNovelSummaryLength),
});
export type NovelBackground = z.infer<typeof backgroundSchema>;
export type ImportedNovelBackground =
  | NovelBackground
  | { format: "text"; summary: string };
export const maxBackgroundFileBytes = 2 * 1024 * 1024;
export type Novel = {
  title: string;
  style: string;
  outline: string;
  /** 启用的写作技法 skill id；仅本机，按白名单解析后注入 Writer。 */
  skills?: string[];
  chapterGoal: string;
  words: string;
  chapters: Chapter[];
  /** 未来章节的细纲规划（尚未落为正文）。 */
  plannedChapters?: PlannedChapter[];
  background?: ImportedNovelBackground;
  checkpoint?: { throughChapterId: string; summary: string };
  updatedAt?: number;
  syncedAt?: number;
};
export type NovelWritingContext = Pick<
  Novel,
  "title" | "style" | "outline" | "skills"
>;

export function createNovel(config: CreationConfig): Novel {
  return {
    title: config.title,
    style: "第三人称，注重人物塑造、场景描写和自然对白。",
    outline: config.storyGoal,
    skills: selectedWritingSkillIds(undefined),
    chapterGoal: "",
    words: String(defaultChapterTarget),
    chapters: [],
  };
}

const newChapterOutput =
  "用具体场景、动作和自然对白呈现变化，避免流水账、重复桥段和旁白点破潜台词；章末停在具体情境，不作总结或预告。篇幅围绕 task.targetWords 展开，建议不超过 task.maxCharacters 字符。只输出一章纯正文，不添加章名、分章符、说明、预告、创作计划、技法/工具说明或代码围栏。";
export const firstChapterGoal = "序言";
const defaultChapterRequirement = "承接前文与大纲，推进下一阶段情节。";

export function novelCheckpointCount(novel: Novel) {
  return novel.checkpoint
    ? novel.chapters.findIndex(
        ({ id }) => id === novel.checkpoint?.throughChapterId,
      ) + 1
    : 0;
}

type NovelHistory = {
  archivedChapters?: { throughChapter: number; summary: string };
  importedBackground?: Novel["background"];
  completedChapters?: Pick<Chapter, "title" | "text" | "brief">[];
};

function novelHistory(
  novel: Novel,
  through = novel.chapters.length,
  includeChapterContext = true,
  includeTurns = false,
): NovelHistory {
  if (!includeChapterContext) return {};
  const checkpointCount = novelCheckpointCount(novel);
  const count = checkpointCount <= through ? checkpointCount : 0;
  const archive =
    novel.checkpoint && count
      ? {
          archivedChapters: {
            throughChapter: count,
            summary: novel.checkpoint.summary,
          },
        }
      : { importedBackground: novel.background };
  return {
    ...archive,
    completedChapters: novel.chapters
      .slice(count, through)
      .map(({ title, text, brief, targetWords }, index, chapters) => {
        // Save generates targetWords only for AI continuations, even with no custom brief.
        const request =
          brief || (targetWords ? defaultChapterRequirement : undefined);
        return {
          title,
          text,
          ...(includeTurns && index >= chapters.length - 3 && request
            ? { brief: request }
            : {}),
        };
      }),
  };
}

export function writerPreset(
  config: CreationConfig,
  { title, style, outline, skills }: Novel,
  scope: WritingSkillScope | WritingSkillScope[] = "chapter",
) {
  return {
    world: config,
    novel: { title, style, outline },
    ...writingSkillsField(skills, scope),
    ...writingSkillCatalogField(skills, scope),
  };
}

export function novelWritingContext(
  novel: Pick<Novel, "title" | "style" | "outline" | "skills">,
): NovelWritingContext {
  return {
    title: novel.title,
    style: novel.style,
    outline: novel.outline,
    skills: selectedWritingSkillIds(novel.skills),
  };
}

export function invalidateEditedCheckpoint(current: Novel, next: Novel) {
  const count = novelCheckpointCount(current);
  if (
    !current.checkpoint ||
    (count &&
      current.background === next.background &&
      current.chapters
        .slice(0, count)
        .every((chapter, index) => chapter === next.chapters[index]))
  )
    return next;
  return { ...next, checkpoint: undefined };
}

export function chapterPrompt(
  config: CreationConfig,
  novel: Novel,
  through = novel.chapters.length,
  partialDraft?: string,
) {
  const following = novel.chapters[through];
  const existing = partialDraft?.trim();
  const excerpt = existing
    ? existing.length > 16000
      ? existing.slice(-16000)
      : existing
    : undefined;
  return JSON.stringify({
    ...novelHistory(novel, through, true, true),
    ...writerPreset(config, novel, "chapter"),
    followingChapter: following
      ? { title: following.title, opening: following.text.slice(0, 1200) }
      : undefined,
    partialDraft: excerpt,
    task: excerpt
      ? {
          mode: "resume",
          chapter: through + 1,
          targetWords: Number(novel.words),
          maxCharacters: maxChapterLength,
          instructions: `本章前半段已写出（见 partialDraft）。请紧接 partialDraft 的末尾无缝续写剩余部分，补全本章并自然收束；有 followingChapter 时让章末衔接其开头。严禁重复、改写或回顾 partialDraft 中已经写过的内容，只输出新增的续写纯正文。${newChapterOutput}`,
          requirements:
            novel.chapterGoal.trim() ||
            "承接已写前半段，继续推进并自然收束本章。",
        }
      : {
          chapter: through + 1,
          targetWords: Number(novel.words),
          maxCharacters: maxChapterLength,
          instructions: `创作 task.chapter 对应的一章。承接目标章之前的剧情，按大纲和本次要求推进；有 followingChapter 时，让结尾接得上其开头，不复述或提前写入后续事件。${newChapterOutput}`,
          requirements: novel.chapterGoal.trim() || defaultChapterRequirement,
        },
  });
}

export function continuationIndex(
  novel: Novel,
  afterChapterId: string | null | undefined,
) {
  // Older drafts do not have an anchor and were always appended.
  if (afterChapterId === undefined) return novel.chapters.length;
  if (afterChapterId === null) return 0;
  const index = novel.chapters.findIndex(({ id }) => id === afterChapterId);
  return index < 0 ? null : index + 1;
}

export function applyChapterContinuation(
  novel: Novel,
  chapter: Chapter,
  afterChapterId: string | null | undefined,
) {
  const index = continuationIndex(novel, afterChapterId);
  if (index === null) return null;
  const following = novel.chapters[index];
  return following
    ? insertChapterBefore(novel, following.id, chapter)
    : {
        ...novel,
        chapters: [
          ...novel.chapters,
          { ...chapter, title: chapterTitle(index) },
        ],
      };
}

function insertionIndex(novel: Novel, beforeId: string) {
  const index = novel.chapters.findIndex((chapter) => chapter.id === beforeId);
  if (index < 0) throw new Error("找不到插入位置，请重新选择章节。");
  return index;
}

export function chapterTitle(index: number) {
  return `第${index + 1}章`;
}

export const maxChapterTitleLength = 80;

export function chapterLengthShortfall(length: number, words: string) {
  if (!isChapterTargetValid(words) || length <= 0) return false;
  return length < Number(words) * 0.75;
}

export function formatChapterLength(length: number, words: string) {
  const current = length.toLocaleString("zh-CN");
  if (!isChapterTargetValid(words)) return `本章 ${current} 字`;
  const target = Number(words).toLocaleString("zh-CN");
  const base = `本章 ${current} / 目标 ${target} 字`;
  return chapterLengthShortfall(length, words) ? `${base} · 偏短` : base;
}

export function renameChapter(
  novel: Novel,
  chapterId: string,
  title: string,
): Novel | null {
  const index = novel.chapters.findIndex((chapter) => chapter.id === chapterId);
  if (index < 0) return null;
  const nextTitle =
    title
      .replace(/[\r\n]+/g, " ")
      .trim()
      .slice(0, maxChapterTitleLength) || chapterTitle(index);
  const current = novel.chapters[index];
  if (current.title === nextTitle) return novel;
  return {
    ...novel,
    chapters: novel.chapters.map((chapter, position) =>
      position === index ? { ...chapter, title: nextTitle } : chapter,
    ),
  };
}

export function rememberChapterBrief(
  chapter: Chapter,
  brief: string | undefined,
): Chapter {
  const text = brief?.trim();
  if (!text) {
    if (chapter.brief === undefined) return chapter;
    const { brief: _removed, ...rest } = chapter;
    return rest;
  }
  return chapter.brief === text ? chapter : { ...chapter, brief: text };
}

export function isTxtChapterHeading(line: string) {
  return /^第[ \t　]*[0-9０-９〇零一二三四五六七八九十百千万两]+[ \t　]*章(?:$|[ \t　:：、.．·\-－—（(][^\r\n]*)$/.test(
    line.trim(),
  );
}

export function escapeTxtChapterLine(line: string) {
  return isTxtChapterHeading(line.replace(/^\\+/, "")) ? `\\${line}` : line;
}

export function unescapeTxtChapterLine(line: string) {
  return line.startsWith("\\") && isTxtChapterHeading(line.replace(/^\\+/, ""))
    ? line.slice(1)
    : line;
}

export function numberedTitle(title: string, index: number) {
  return /^第[1-9]\d*章$/.test(title) ? chapterTitle(index) : title;
}

export function removeChapter(novel: Novel, chapterId: string): Novel {
  return {
    ...novel,
    chapters: novel.chapters
      .filter(({ id }) => id !== chapterId)
      .map((chapter, index) => {
        const title = numberedTitle(chapter.title, index);
        return title === chapter.title ? chapter : { ...chapter, title };
      }),
  };
}

export function reorderChapters(
  novel: Novel,
  fromIndex: number,
  toIndex: number,
): Novel {
  const count = novel.chapters.length;
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= count ||
    toIndex >= count
  ) {
    return novel;
  }
  const next = [...novel.chapters];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return {
    ...novel,
    chapters: next.map((chapter, index) => {
      const title = numberedTitle(chapter.title, index);
      return title === chapter.title ? chapter : { ...chapter, title };
    }),
  };
}

export function insertChapterPrompt(
  config: CreationConfig,
  novel: Novel,
  beforeId: string,
  requirements: string,
) {
  const index = insertionIndex(novel, beforeId);
  const preset = writerPreset(config, novel, ["chapter", "plot"]);
  const task = {
    mode: "insert",
    chapter: index + 1,
    targetWords: Number(novel.words),
    maxCharacters: maxChapterLength,
    instructions: `${
      index === 0
        ? "创作新的开篇。结合已有前置剧情，让收尾接得上原第一章的开头。"
        : "在所选两章之间补写一章。开篇承接上一章末尾，收尾衔接下一章开篇。两侧正文固定，不复述或改写，不提前兑现下文的事件、转折或伏笔。"
    }${newChapterOutput}`,
    requirements:
      requirements.trim() ||
      (index === 0
        ? "根据世界设定与大纲创作开篇。"
        : "补写一章，保留前后章节的既有剧情和伏笔。"),
  };
  if (index === 0) {
    const prompt = JSON.stringify({
      ...preset,
      importedBackground: novel.background,
      followingChapters: [
        {
          title: novel.chapters[0].title,
          text: novel.chapters[0].text.slice(0, 1200),
        },
      ],
      task,
    });
    if (prompt.length > maxNovelPromptLength)
      throw new Error("开篇的写作上下文过长，请缩减设定或写作要求后重试。");
    return prompt;
  }

  const chapterContext = ({ title, text }: Chapter, position: number) => ({
    chapter: position + 1,
    title: numberedTitle(title, position),
    text,
  });
  const prompt = JSON.stringify({
    ...preset,
    importedBackground: novel.background,
    previousChapters: [chapterContext(novel.chapters[index - 1], index - 1)],
    followingChapters: [chapterContext(novel.chapters[index], index + 1)],
    task,
  });
  if (prompt.length > maxNovelPromptLength)
    throw new Error("插入点两侧的章节上下文过长，请缩减正文或背景设定后重试。");
  return prompt;
}

export function insertChapterBefore(
  novel: Novel,
  beforeId: string,
  chapter: Omit<Chapter, "title">,
): Novel {
  const index = insertionIndex(novel, beforeId);
  return {
    ...novel,
    chapters: [
      ...novel.chapters.slice(0, index),
      { ...chapter, title: chapterTitle(index) },
      ...novel.chapters.slice(index),
    ].map((existing, position) => {
      const title = numberedTitle(existing.title, position);
      return title === existing.title ? existing : { ...existing, title };
    }),
  };
}

export function summaryPrompt(config: CreationConfig, novel: Novel) {
  return JSON.stringify({
    world: config,
    sourceTitle: novel.title,
    ...novelHistory(novel),
    task: "总结已完成的剧情，供另一部小说作为上下文背景使用。",
  });
}

export function rewritePrompt(
  config: CreationConfig,
  novel: Novel,
  chapterId: string,
  requirements: string,
  range?: ChapterTextRange,
  compactContext = false,
  minimalContext = false,
  previousRewrite?: RewriteTurn,
  sourceText?: string,
) {
  const index = novel.chapters.findIndex((chapter) => chapter.id === chapterId);
  const effectiveText =
    sourceText !== undefined ? sourceText : novel.chapters[index]?.text;
  if (index < 0 || !effectiveText?.trim())
    throw new Error("找不到可重写的章节正文。");
  const { title } = novel.chapters[index];
  const text = effectiveText;
  const position = { chapter: index + 1, title };
  const selection = range ? splitChapterText(text, range) : undefined;
  const minimal = Boolean(minimalContext && selection);
  const compact = compactContext || minimal;
  const targetChapter = selection
    ? {
        ...position,
        selection: minimal
          ? { text: selection.text }
          : {
              before: selection.before,
              text: selection.text,
              after: selection.after,
            },
      }
    : { ...position, text };
  const history = novelHistory(novel, index, !compact);
  const output =
    "建议不超过 task.maxCharacters 字符。不添加章名、说明、改动清单或代码围栏。";
  const scope = selection
    ? minimal
      ? "只输出 selection.text 的完整替换正文。客户端会原样嵌回原文选区；禁止扩写、复述或补写选段之外的任何内容，也不要输出未提供的上下文。保持原选段的人称、时态、叙述视角和起止边界。"
      : "只输出 selection.text 的完整替换正文。before/after 仅供衔接参考，禁止改写、复述或输出它们。保持原选段的人称、时态、叙述视角和起止边界，确保可直接嵌回原位。"
    : "只输出 targetChapter.text 的完整替换正文。承接前文，保持原章的叙述视角和起止边界，保留关键事件和后文依赖的事实。";
  const maxCharacters = selection
    ? Math.max(
        selection.text.length,
        maxChapterLength - (text.length - selection.text.length),
      )
    : maxChapterLength;
  const prompt = JSON.stringify({
    ...history,
    ...writerPreset(config, novel, "rewrite"),
    targetChapter,
    previousRewrite,
    task: {
      instructions: `${scope}${output}`,
      maxCharacters,
      requirements:
        requirements.trim() || "改善语言、节奏和过渡，保留关键剧情。",
    },
  });
  if (prompt.length > maxNovelPromptLength)
    throw new Error(
      minimal
        ? "极简上下文仍然过长，请缩短选段或设定后重试。"
        : compact
          ? "精简上下文仍然过长，请压缩前文或缩短本章正文及设定后重试。"
          : "润色上下文过长，请开启「精简上下文」后重试。",
    );
  return prompt;
}

export function replaceChapter(novel: Novel, chapter: Chapter): Novel {
  return {
    ...novel,
    chapters: novel.chapters.map((item) =>
      item.id === chapter.id ? chapter : item,
    ),
  };
}

export function replaceChapterText(
  novel: Novel,
  chapterId: string,
  text: string,
  range?: ChapterTextRange,
): Novel {
  return {
    ...novel,
    chapters: novel.chapters.map((chapter) => {
      if (chapter.id !== chapterId) return chapter;
      return {
        ...chapter,
        text: replaceTextRange(chapter.text, text, range),
      };
    }),
  };
}

export function createBackground(
  config: CreationConfig,
  novel: Novel,
  summary: string,
): NovelBackground {
  return backgroundSchema.parse({
    format: "novel-background",
    schemaVersion: 1,
    source: {
      title: novel.title,
      chapterCount: novel.chapters.length,
      throughChapterId: novel.chapters.at(-1)?.id,
    },
    createdAt: new Date().toISOString(),
    world: config,
    summary,
  });
}

const backgroundMarker = "\n\n<!-- novel-background\n";

function normalizeBackgroundFile(text: string) {
  if (new TextEncoder().encode(text).length > maxBackgroundFileBytes)
    throw new Error("背景文件不能超过 2 MB");
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trimEnd();
}

export function parseBackgroundFile(text: string): NovelBackground {
  return parseExportedBackground(normalizeBackgroundFile(text));
}

function parseExportedBackground(normalized: string): NovelBackground {
  const position = normalized.lastIndexOf(backgroundMarker);
  const header = normalized.match(/^# [^\n]+\n\n/);
  if (position < 0 || !header || !normalized.endsWith("\n-->"))
    throw new Error("无法识别旧版 Markdown 背景总结文件。");
  let metadata: unknown;
  try {
    metadata = JSON.parse(
      normalized.slice(position + backgroundMarker.length, -4),
    );
  } catch {
    throw new Error("旧版背景文件的来源信息损坏，请换一份文件。");
  }
  const result = backgroundSchema.safeParse({
    ...(metadata && typeof metadata === "object" ? metadata : {}),
    summary: normalized.slice(header[0].length, position).trim(),
  });
  if (!result.success) throw new Error("旧版背景文件的格式或版本不支持。");
  return result.data;
}

export function exportNovel(novel: Novel) {
  const chapters = novel.chapters.map((chapter, index) => {
    let title = chapter.title.replace(/[\r\n]+/g, " ").trim();
    if (!isTxtChapterHeading(title)) {
      const number = chapterTitle(index);
      title = title ? `${number} ${title}` : number;
    }
    const body = chapter.text
      .trim()
      .split(/\r\n?|\n/)
      .map(escapeTxtChapterLine)
      .join("\n");
    return `${title}\n\n${body}`;
  });
  const title = escapeTxtChapterLine(novel.title);
  return `${title}\n\n${chapters.join("\n\n")}\n`;
}

export function novelRequest(
  roomId: string,
  prompt: string,
  task: NovelTask = "chapter",
) {
  return { roomId, prompt, task };
}
