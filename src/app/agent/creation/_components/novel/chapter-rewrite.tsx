"use client";

import { Button, DsIcon, Input } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { MarkdownProse } from "@/components/ui/unified-markdown";
import { renderChapterMarkdown } from "./chapter-markdown";
import { maxChapterTitleLength } from "./model";
import {
  defaultNovelTypography,
  estimateReadingMinutes,
  type NovelTypography,
  readingProseClasses,
} from "./novel-typography";

export function ChapterReading({
  title,
  text,
  brief,
  chapterPosition,
  totalChapters,
  typography = defaultNovelTypography,
  appliedLength,
  reuseDisabled,
  renameDisabled,
  onRename,
  onReuseBrief,
}: {
  title: string;
  text: string;
  brief?: string;
  chapterPosition?: number;
  totalChapters?: number;
  typography?: NovelTypography;
  appliedLength?: number;
  reuseDisabled?: boolean;
  renameDisabled?: boolean;
  onRename?: (title: string) => void;
  onReuseBrief?: (brief: string) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const cancelRename = useRef(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title);
  const markEnd = appliedLength;
  const content = useMemo(
    () =>
      renderChapterMarkdown(
        text,
        markEnd !== undefined ? { start: 0, end: markEnd } : undefined,
      ),
    [markEnd, text],
  );
  const readingMinutes = estimateReadingMinutes(text.length);
  useLayoutEffect(() => {
    if (!editingTitle) return;
    titleInput.current?.focus();
    titleInput.current?.select();
  }, [editingTitle]);

  function commitTitle() {
    if (cancelRename.current) {
      cancelRename.current = false;
      return;
    }
    setEditingTitle(false);
    const next = titleDraft.replace(/[\r\n]+/g, " ").trim();
    if (next !== title) onRename?.(next);
  }

  return (
    <article className="mx-auto flex w-full max-w-3xl xl:max-w-4xl flex-col gap-7 rounded-(--board-paper-radius) border border-(--board-line) bg-card px-5 pb-9 pt-6 shadow-(--board-paper-shadow) sm:gap-9 sm:px-12 sm:pt-10 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
      <header className="flex flex-col gap-2.5 border-b border-foreground/20 pb-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          {editingTitle ? (
            <Input
              ref={titleInput}
              aria-label="章名"
              className="h-auto font-book text-3xl md:text-4xl"
              maxLength={maxChapterTitleLength}
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.target.value)}
              onBlur={commitTitle}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  cancelRename.current = true;
                  setTitleDraft(title);
                  setEditingTitle(false);
                }
              }}
            />
          ) : (
            <h3
              ref={heading}
              className="min-w-0 font-book text-3xl leading-snug sm:text-4xl"
            >
              <button
                type="button"
                className="group inline-flex max-w-full items-baseline gap-2 wrap-anywhere rounded-sm px-1 -mx-1 text-left enabled:hover:bg-(--board-hover) disabled:cursor-default"
                disabled={renameDisabled || !onRename}
                title={renameDisabled ? undefined : "点击修改章名"}
                onClick={() => {
                  setTitleDraft(title);
                  setEditingTitle(true);
                }}
              >
                <span>{title}</span>
                {!renameDisabled && onRename ? (
                  <DsIcon
                    name="pencil"
                    size="sm"
                    className="shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-80 group-focus-visible:opacity-80"
                    aria-hidden
                  />
                ) : null}
              </button>
            </h3>
          )}
          {appliedLength !== undefined ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs text-primary">
              <DsIcon name="check" size="sm" />
              已应用润色
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
          {chapterPosition !== undefined && totalChapters !== undefined ? (
            <span>
              第 {chapterPosition} / {totalChapters} 章
            </span>
          ) : null}
          <span>{text.length.toLocaleString("zh-CN")} 字</span>
          {readingMinutes > 0 ? (
            <span>约 {readingMinutes} 分钟读完</span>
          ) : null}
        </div>
      </header>
      <MarkdownProse
        className={cn(
          "min-w-0 wrap-break-word text-foreground prose-p:my-4 [&_[data-rewrite-mark]]:bg-emerald-400/30 [&_[data-rewrite-mark]]:text-inherit",
          readingProseClasses(typography),
        )}
      >
        {content}
      </MarkdownProse>
      {brief ? (
        <div className="flex flex-col gap-2 rounded-sm border-l-2 border-(--board-line) bg-(--board-note) p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              本章要求
            </p>
            {onReuseBrief ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={reuseDisabled}
                onClick={() => onReuseBrief(brief)}
              >
                用作下一章要求
              </Button>
            ) : null}
          </div>
          <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {brief}
          </p>
        </div>
      ) : null}
    </article>
  );
}
