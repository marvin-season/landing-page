"use client";

import { Button, Input } from "@landing-page/design-system";
import { Check } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { MarkdownProse } from "@/components/ui/unified-markdown";
import { renderChapterMarkdown } from "./chapter-markdown";
import { maxChapterTitleLength } from "./model";

export function ChapterReading({
  title,
  text,
  brief,
  appliedLength,
  reuseDisabled,
  renameDisabled,
  onRename,
  onReuseBrief,
}: {
  title: string;
  text: string;
  brief?: string;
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
    <article className="mx-auto flex w-full max-w-3xl xl:max-w-4xl flex-col gap-7 rounded-(--board-paper-radius) border border-(--board-line) bg-card px-4 pb-8 pt-6 shadow-(--board-paper-shadow) sm:gap-10 sm:px-12 sm:pt-10 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-foreground/25 pb-5">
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
              className="max-w-full wrap-anywhere rounded-sm px-1 -mx-1 text-left enabled:hover:bg-(--board-hover) disabled:cursor-default"
              disabled={renameDisabled || !onRename}
              title={renameDisabled ? undefined : "修改章名"}
              onClick={() => {
                setTitleDraft(title);
                setEditingTitle(true);
              }}
            >
              {title}
            </button>
          </h3>
        )}
        {appliedLength !== undefined ? (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Check className="size-3.5 text-emerald-500" />
            已应用润色
          </span>
        ) : null}
      </header>
      <MarkdownProse className="min-w-0 wrap-break-word font-book text-[1.0625rem] leading-[1.95] text-foreground sm:text-lg sm:leading-[1.95] prose-p:my-4 [&_[data-rewrite-mark]]:bg-emerald-400/30 [&_[data-rewrite-mark]]:text-inherit">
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
