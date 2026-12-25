"use client";

import { Button } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { useMemo, useState } from "react";
import {
  buildChapterDiff,
  type ChapterDiffLine,
  collapseUnchangedRows,
  summarizeChapterDiff,
} from "./chapter-diff";
import type { Chapter } from "./model";

function DiffCell({
  line,
  side,
  reading,
}: {
  line: ChapterDiffLine | null;
  side: "left" | "right";
  reading: boolean;
}) {
  const inlineHighlight =
    side === "left" ? "bg-red-500/25 line-through" : "bg-emerald-500/25";
  return (
    <div
      className={cn(
        reading
          ? "flex min-h-7 min-w-0 items-baseline gap-1.5 border-b border-border/35 px-2 py-0.5 font-book text-sm leading-6 sm:px-2.5"
          : "flex min-h-7 min-w-0 items-baseline border-b border-border/50 px-3 py-1.5 font-book text-[0.95rem] leading-7",
        reading && side === "left" && "border-r border-r-border",
        !reading && side === "left" && "border-r border-r-border/60",
        line?.wholeLine &&
          (side === "left" ? "bg-red-500/10" : "bg-emerald-500/10"),
        line === null && "bg-muted/20",
      )}
    >
      <span
        className={cn(
          "w-9 shrink-0 select-none pr-3 text-right font-mono text-xs text-muted-foreground/70 tabular-nums",
          reading && "w-4 pr-0 text-[10px] sm:w-5",
        )}
      >
        {line?.number ?? ""}
      </span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap wrap-break-word">
        {line?.parts.map((part) => (
          <span
            key={part.start}
            className={part.changed ? inlineHighlight : undefined}
          >
            {part.text}
          </span>
        )) ?? "\u00a0"}
        {line?.changedBreak ? (
          <span title="换行" className={cn("select-none", inlineHighlight)}>
            {"\u21b5"}
          </span>
        ) : null}
      </span>
    </div>
  );
}

export function ChapterDiffView({
  base,
  draft,
  baseLabel = "原稿",
  draftLabel = "草稿",
  layout = "default",
}: {
  base: Chapter;
  draft: Chapter;
  baseLabel?: string;
  draftLabel?: string;
  layout?: "default" | "reading";
}) {
  const rows = useMemo(
    () => buildChapterDiff(base.text, draft.text),
    [base.text, draft.text],
  );
  const summary = useMemo(() => summarizeChapterDiff(rows), [rows]);
  const hasManyUnchanged =
    rows.length > 8 && rows.length - summary.changedRows > 4;
  const [onlyChanges, setOnlyChanges] = useState(false);
  const displayItems = useMemo(
    () =>
      onlyChanges && hasManyUnchanged
        ? collapseUnchangedRows(rows, 1)
        : rows.map((row, index) => ({ kind: "row" as const, row, index })),
    [hasManyUnchanged, onlyChanges, rows],
  );

  const reading = layout === "reading";
  const summaryBar = (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-muted/25 px-3 py-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums text-muted-foreground">
        <span>
          {summary.changedRows
            ? `${summary.changedRows} 处行改动`
            : "正文无改动"}
        </span>
        {summary.addedChars > 0 ? (
          <span className="text-emerald-700 dark:text-emerald-400">
            +{summary.addedChars.toLocaleString("zh-CN")} 字
          </span>
        ) : null}
        {summary.removedChars > 0 ? (
          <span className="text-destructive">
            -{summary.removedChars.toLocaleString("zh-CN")} 字
          </span>
        ) : null}
      </div>
      {hasManyUnchanged ? (
        <Button
          type="button"
          size="sm"
          variant={onlyChanges ? "soft" : "ghost"}
          className="h-6 px-2 text-xs"
          onClick={() => setOnlyChanges((value) => !value)}
        >
          {onlyChanges ? "显示全文" : "仅看改动"}
        </Button>
      ) : null}
    </div>
  );
  const headings = (
    <div
      className={cn(
        "grid shrink-0 grid-cols-2 border-b border-border bg-muted/40 text-sm font-medium",
        reading && "sticky top-0 z-10 bg-card",
      )}
    >
      <div
        className={cn(
          "border-r border-border px-3 py-1.5 text-muted-foreground",
          reading && "min-w-0 px-2 py-1.5 sm:px-2.5",
        )}
      >
        <span>{baseLabel}</span>
        {reading && base.title ? (
          <p className="truncate text-[11px] font-normal" title={base.title}>
            {base.title}
          </p>
        ) : null}
      </div>
      <div
        className={cn(
          "px-3 py-1.5",
          reading && "min-w-0 px-2 py-1.5 sm:px-2.5",
        )}
      >
        <span>{draftLabel}</span>
        {reading && draft.title ? (
          <p
            className="truncate text-[11px] font-normal text-muted-foreground"
            title={draft.title}
          >
            {draft.title}
          </p>
        ) : null}
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        "flex min-h-48 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-border/80 bg-background",
        reading && "bg-background/55",
      )}
    >
      {summaryBar}
      {reading ? null : headings}
      <div
        className={cn(
          "min-h-0 flex-1 overflow-auto",
          reading && "overscroll-contain",
        )}
      >
        {reading ? headings : null}
        <div
          className={
            reading ? "grid min-w-0 grid-cols-2" : "grid min-w-2xl grid-cols-2"
          }
        >
          {displayItems.map((item) =>
            item.kind === "skipped" ? (
              <button
                key={`skip:${item.startIndex}`}
                type="button"
                className="col-span-2 border-b border-border/40 bg-muted/30 py-1.5 text-center text-xs text-muted-foreground hover:bg-(--board-hover) hover:text-foreground"
                onClick={() => setOnlyChanges(false)}
              >
                ··· 已折叠 {item.count} 行未改动内容（点击展开全文） ···
              </button>
            ) : (
              <div
                className="contents"
                key={`${item.row.left?.number}:${item.row.right?.number}:${item.index}`}
              >
                <DiffCell line={item.row.left} side="left" reading={reading} />
                <DiffCell
                  line={item.row.right}
                  side="right"
                  reading={reading}
                />
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
