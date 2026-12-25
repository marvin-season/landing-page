"use client";

import { EmptyState } from "@landing-page/biz-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Spinner,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { creationRequest } from "@/lib/creation/client";
import type { CreationRoom } from "@/lib/creation/model";
import type {
  ChapterReviewIssue,
  ChapterReviewReport,
} from "@/lib/creation/novel-chapter-review";
import { getBrowserFingerprint } from "./browser-fingerprint";
import type { Chapter, Novel } from "./model";

const categoryLabel: Record<ChapterReviewIssue["category"], string> = {
  continuity: "连续性",
  character: "人物/知情",
  pov: "叙述视角",
  pacing: "节奏结构",
  prose: "文笔对白",
};

const severityMeta: Record<
  ChapterReviewIssue["severity"],
  { label: string; className: string }
> = {
  high: {
    label: "重要",
    className: "bg-destructive/15 text-destructive",
  },
  medium: {
    label: "建议",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
  low: {
    label: "微调",
    className: "bg-muted text-muted-foreground",
  },
};

export function ChapterReviewDialog({
  open,
  onOpenChange,
  room,
  novel,
  chapter,
  chapterIndex,
  disabled,
  onApplySuggestion,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: CreationRoom;
  novel: Novel;
  chapter: Chapter | undefined;
  chapterIndex: number;
  disabled: boolean;
  onApplySuggestion: (chapter: Chapter, suggestion: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ChapterReviewReport | null>(null);
  const [checkedChapterId, setCheckedChapterId] = useState<string>("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setLoading(false);
      setError("");
    } else if (chapter && chapter.id !== checkedChapterId) {
      setReport(null);
      setError("");
    }
  }, [chapter, checkedChapterId, open]);

  async function runReview() {
    if (!chapter || !chapter.text.trim() || loading || disabled) return;
    setError("");
    setLoading(true);
    setReport(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const previous =
        chapterIndex > 0 ? novel.chapters[chapterIndex - 1] : undefined;
      const fingerprint = await getBrowserFingerprint().catch(() => undefined);
      const data = await creationRequest<{ report: ChapterReviewReport }>(
        `rooms/${room.id}/review-chapter`,
        "POST",
        {
          chapter: {
            number: chapterIndex + 1,
            title: chapter.title,
            text: chapter.text,
          },
          style: novel.style,
          outline: novel.outline,
          checkpointSummary: novel.checkpoint?.summary,
          previousChapter: previous
            ? {
                title: previous.title,
                ending: previous.text.slice(-2000),
              }
            : undefined,
          ...(fingerprint ? { fingerprint } : {}),
        },
        controller.signal,
      );
      setReport(data.report);
      setCheckedChapterId(chapter.id);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "审稿体检失败。");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-creation-panel=""
        className="flex max-h-[min(85dvh,46rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 flex-row items-center justify-between gap-2 border-b border-border px-4 py-3 pr-12 text-left">
          <div className="min-w-0">
            <DialogTitle className="truncate text-base">
              本章审稿体检{chapter ? ` · ${chapter.title}` : ""}
            </DialogTitle>
            <DialogDescription className="text-xs">
              只读检查人物知情穿帮、时间线矛盾、视角漂移与节奏问题，不直接修改正文。
            </DialogDescription>
          </div>
          <Button
            type="button"
            size="sm"
            className="shrink-0"
            disabled={loading || disabled || !chapter?.text.trim()}
            onClick={() => void runReview()}
          >
            {loading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Sparkles data-icon="inline-start" />
            )}
            {loading ? "体检中…" : report ? "重新体检" : "开始体检"}
          </Button>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {error ? (
            <Alert className="mb-3 px-3 py-2">
              <AlertDescription className="text-xs text-destructive">
                {error}
              </AlertDescription>
            </Alert>
          ) : null}

          {loading ? (
            <p
              role="status"
              className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
            >
              <Spinner size="md" />
              正在对照前文与世界设定检查本章…
            </p>
          ) : !report ? (
            <EmptyState
              icon="book-open"
              title="准备开始审稿体检"
              description="点击右上角「开始体检」，AI 编辑将列出具体问题与可直接用于润色的修改建议。"
              className="border-0 bg-transparent py-8"
            />
          ) : (
            <div className="flex flex-col gap-3">
              {report.summary ? (
                <p className="rounded-md bg-muted/40 px-3 py-2 text-xs leading-relaxed text-foreground">
                  {report.summary}
                </p>
              ) : null}
              {report.issues.length === 0 ? (
                <EmptyState
                  icon="check"
                  title="本章未发现明显设定或连续性问题"
                  description="时间线、人物知情范围与整体节奏均保持连贯。"
                  className="border-0 bg-transparent py-6"
                />
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {report.issues.map((issue) => {
                    const sev = severityMeta[issue.severity];
                    return (
                      <li
                        key={issue.id}
                        className="flex flex-col gap-2 rounded-lg border border-border/80 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[11px] font-medium",
                                sev.className,
                              )}
                            >
                              {sev.label}
                            </span>
                            <span className="font-medium text-foreground">
                              {categoryLabel[issue.category]}
                            </span>
                          </div>
                          {chapter ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="soft"
                              className="h-7 px-2 text-xs"
                              disabled={disabled}
                              onClick={() => {
                                onApplySuggestion(chapter, issue.suggestion);
                                onOpenChange(false);
                              }}
                            >
                              填入润色指令
                            </Button>
                          ) : null}
                        </div>
                        {issue.quote ? (
                          <blockquote className="border-l-2 border-(--board-line) bg-muted/30 px-2.5 py-1 text-muted-foreground">
                            “{issue.quote}”
                          </blockquote>
                        ) : null}
                        <p className="leading-5 text-foreground">
                          <span className="font-medium">问题：</span>
                          {issue.problem}
                        </p>
                        <p className="leading-5 text-muted-foreground">
                          <span className="font-medium text-foreground/85">
                            建议：
                          </span>
                          {issue.suggestion}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
