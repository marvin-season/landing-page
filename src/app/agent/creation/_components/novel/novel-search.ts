import type { Chapter, Novel } from "./model";

export type NovelSearchMatch = {
  chapterId: string;
  chapterTitle: string;
  chapterIndex: number;
  start: number;
  end: number;
  before: string;
  match: string;
  after: string;
};

export type NovelChapterSearchGroup = {
  chapterId: string;
  chapterTitle: string;
  chapterIndex: number;
  matches: NovelSearchMatch[];
};

const snippetRadius = 24;

export function searchNovelChapters(
  chapters: readonly Chapter[],
  rawQuery: string,
  { caseSensitive = false }: { caseSensitive?: boolean } = {},
): { groups: NovelChapterSearchGroup[]; totalMatches: number } {
  if (!rawQuery) return { groups: [], totalMatches: 0 };
  const needle = caseSensitive ? rawQuery : rawQuery.toLowerCase();
  const groups: NovelChapterSearchGroup[] = [];
  let totalMatches = 0;

  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex++) {
    const chapter = chapters[chapterIndex];
    const haystack = caseSensitive ? chapter.text : chapter.text.toLowerCase();
    const matches: NovelSearchMatch[] = [];
    let from = 0;
    while (from <= haystack.length - needle.length) {
      const start = haystack.indexOf(needle, from);
      if (start < 0) break;
      const end = start + rawQuery.length;
      const beforeStart = Math.max(0, start - snippetRadius);
      const afterEnd = Math.min(chapter.text.length, end + snippetRadius);
      matches.push({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        chapterIndex,
        start,
        end,
        before:
          (beforeStart > 0 ? "…" : "") +
          chapter.text.slice(beforeStart, start).replace(/\s+/g, " "),
        match: chapter.text.slice(start, end),
        after:
          chapter.text.slice(end, afterEnd).replace(/\s+/g, " ") +
          (afterEnd < chapter.text.length ? "…" : ""),
      });
      from = end;
    }
    if (matches.length) {
      totalMatches += matches.length;
      groups.push({
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        chapterIndex,
        matches,
      });
    }
  }
  return { groups, totalMatches };
}

export function replaceNovelMatches(
  novel: Novel,
  rawQuery: string,
  replacement: string,
  {
    caseSensitive = false,
    chapterIds,
  }: { caseSensitive?: boolean; chapterIds?: ReadonlySet<string> } = {},
): { novel: Novel; replacedCount: number; affectedChapters: number } {
  if (!rawQuery || rawQuery === replacement) {
    return { novel, replacedCount: 0, affectedChapters: 0 };
  }
  const needle = caseSensitive ? rawQuery : rawQuery.toLowerCase();
  let replacedCount = 0;
  let affectedChapters = 0;

  const nextChapters = novel.chapters.map((chapter) => {
    if (chapterIds && !chapterIds.has(chapter.id)) return chapter;
    const haystack = caseSensitive ? chapter.text : chapter.text.toLowerCase();
    let from = 0;
    let cursor = 0;
    let changed = false;
    let out = "";
    while (from <= haystack.length - needle.length) {
      const start = haystack.indexOf(needle, from);
      if (start < 0) break;
      const end = start + rawQuery.length;
      out += chapter.text.slice(cursor, start) + replacement;
      cursor = end;
      from = end;
      replacedCount++;
      changed = true;
    }
    if (!changed) return chapter;
    affectedChapters++;
    out += chapter.text.slice(cursor);
    return { ...chapter, text: out };
  });

  if (!affectedChapters) {
    return { novel, replacedCount: 0, affectedChapters: 0 };
  }
  return {
    novel: { ...novel, chapters: nextChapters },
    replacedCount,
    affectedChapters,
  };
}
