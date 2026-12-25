"use client";

import {
  Button,
  DsIcon,
  Pagination,
  SelectItem,
} from "@landing-page/design-system";

import { CreationSelect } from "../creation-select";

export type ChapterIndexEntry = {
  id: string;
  title: string;
  pending?: boolean;
  hasDraft?: boolean;
};

export function ChapterIndex({
  chapters,
  value,
  disabled,
  onSelect,
}: {
  chapters: ChapterIndexEntry[];
  value: string;
  disabled?: boolean;
  onSelect: (id: string) => void;
}) {
  if (chapters.length === 0) return null;
  const selected = Math.max(
    0,
    chapters.findIndex((chapter) => chapter.id === value),
  );

  function chapterAt(page: number) {
    return chapters[page - 1];
  }

  return (
    <>
      <CreationSelect
        label="按章名跳转"
        title="按章名跳转"
        size="sm"
        className="w-36 max-w-full"
        value={chapters[selected].id}
        disabled={disabled}
        onValueChange={onSelect}
      >
        {chapters.map((chapter, index) => (
          <SelectItem key={chapter.id} value={chapter.id}>
            {index + 1} · {chapter.title}
            {chapter.pending
              ? " · 构思中"
              : chapter.hasDraft
                ? " · 有草稿"
                : ""}
          </SelectItem>
        ))}
      </CreationSelect>
      <Pagination
        className="hidden shrink-0 md:flex [&_[aria-current=page]]:bg-(--board-selected) [&_[aria-current=page]]:text-(--board-ink) [&_[aria-current=page]]:shadow-none"
        aria-label="章节切换"
        count={chapters.length}
        page={selected + 1}
        disabled={disabled}
        previousLabel="上一章"
        nextLabel="下一章"
        previousTitle="上一章（←）"
        nextTitle="下一章（→）"
        onPageChange={(page) => {
          const chapter = chapterAt(page);
          if (chapter && chapter.id !== value) onSelect(chapter.id);
        }}
        getPageLabel={(page) =>
          chapterAt(page)?.hasDraft ? (
            <span className="font-semibold text-destructive">{page}</span>
          ) : (
            page
          )
        }
        getPageTitle={(page) => {
          const chapter = chapterAt(page);
          return chapter?.hasDraft
            ? `${chapter.title} · 有草稿`
            : chapter?.title;
        }}
        getPageClassName={(page) =>
          chapterAt(page)?.pending
            ? "border border-dashed border-primary/50"
            : page === selected + 1 && chapterAt(page)?.hasDraft
              ? "bg-destructive/10 hover:bg-destructive/15"
              : undefined
        }
        getPageAriaLabel={(page) => {
          const chapter = chapterAt(page);
          if (!chapter) return undefined;
          return chapter.pending
            ? `第${page}章 ${chapter.title}，正在构思`
            : `第${page}章 ${chapter.title}${chapter.hasDraft ? "，有草稿" : ""}`;
        }}
      />
    </>
  );
}

export function ChapterFooterNavigation({
  previousChapter,
  nextChapter,
  currentPosition,
  totalChapters,
  disabled,
  onSelect,
}: {
  previousChapter?: ChapterIndexEntry;
  nextChapter?: ChapterIndexEntry;
  currentPosition?: number;
  totalChapters?: number;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <nav
      aria-label="章节切换"
      className="mx-auto flex w-full max-w-3xl xl:max-w-4xl items-center justify-between gap-3 border-t border-border/70 pt-4"
    >
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="max-w-[42%] justify-start"
        disabled={disabled || !previousChapter}
        title={
          previousChapter ? `上一章：${previousChapter.title}` : "已是第一章"
        }
        onClick={() => {
          if (previousChapter) onSelect(previousChapter.id);
        }}
      >
        <DsIcon name="chevron-left" size="md" data-icon="inline-start" />
        <span className="truncate">
          {previousChapter ? previousChapter.title : "上一章"}
        </span>
      </Button>
      {currentPosition && totalChapters ? (
        <span className="hidden shrink-0 text-xs text-muted-foreground tabular-nums sm:inline">
          {currentPosition} / {totalChapters}
        </span>
      ) : null}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="max-w-[42%] justify-end"
        disabled={disabled || !nextChapter}
        title={nextChapter ? `下一章：${nextChapter.title}` : "已是最后一章"}
        onClick={() => {
          if (nextChapter) onSelect(nextChapter.id);
        }}
      >
        <span className="truncate">
          {nextChapter ? nextChapter.title : "下一章"}
        </span>
        <DsIcon name="chevron-right" size="md" data-icon="inline-end" />
      </Button>
    </nav>
  );
}
