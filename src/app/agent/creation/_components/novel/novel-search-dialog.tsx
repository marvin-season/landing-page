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
  Input,
  Switch,
} from "@landing-page/design-system";
import { useId, useMemo, useState } from "react";
import type { Novel } from "./model";
import { useNovelConfirm } from "./novel-confirm-dialog";
import { replaceNovelMatches, searchNovelChapters } from "./novel-search";

export function NovelSearchDialog({
  open,
  onOpenChange,
  novel,
  draftChapterIds,
  disabled,
  onSelectChapter,
  onReplace,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  novel: Novel;
  draftChapterIds: ReadonlySet<string>;
  disabled: boolean;
  onSelectChapter: (chapterId: string) => void;
  onReplace: (next: Novel, label: string) => Promise<boolean>;
}) {
  const confirm = useNovelConfirm();
  const caseId = useId();
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const { groups, totalMatches } = useMemo(
    () => searchNovelChapters(novel.chapters, query, { caseSensitive }),
    [caseSensitive, novel.chapters, query],
  );

  async function runReplace(
    chapterIds?: ReadonlySet<string>,
    scopeLabel?: string,
  ) {
    if (!query || disabled || replacing) return;
    setError("");
    setNotice("");
    const result = replaceNovelMatches(novel, query, replacement, {
      caseSensitive,
      chapterIds,
    });
    if (!result.replacedCount) return;
    const touchedDrafts = result.novel.chapters.filter(
      (chapter, index) =>
        chapter !== novel.chapters[index] && draftChapterIds.has(chapter.id),
    );
    const draftHint = touchedDrafts.length
      ? `\n注意：其中 ${touchedDrafts.length} 章存在未保存的本机草稿，替换仅更新已保存正文。`
      : "";
    const confirmed = await confirm({
      title: scopeLabel ? `替换「${scopeLabel}」中的匹配项` : "全书批量替换",
      description: `将 ${result.affectedChapters} 章中的 ${result.replacedCount} 处「${query}」替换为「${replacement}」？替换前的整本内容会保留在作品版本中。${draftHint}`,
      confirmLabel: "确认替换",
    });
    if (!confirmed) return;
    setReplacing(true);
    try {
      const label = scopeLabel
        ? `替换正文 · ${scopeLabel}（${result.replacedCount}处）`
        : `全书替换 · ${result.replacedCount}处`;
      const saved = await onReplace(result.novel, label);
      if (saved) {
        setNotice(
          `已替换 ${result.affectedChapters} 章中的 ${result.replacedCount} 处内容。`,
        );
      } else {
        setError("替换未能保存，请稍后重试。");
      }
    } finally {
      setReplacing(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-creation-panel=""
        className="flex max-h-[min(85dvh,46rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 pr-12 text-left">
          <DialogTitle className="text-base">全文查找与替换</DialogTitle>
          <DialogDescription className="text-xs">
            跨全部已保存章节搜索关键词、快速跳转或批量替换（替换会记入作品版本）。
          </DialogDescription>
        </DialogHeader>

        <div className="flex shrink-0 flex-col gap-2.5 border-b border-border px-4 py-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setNotice("");
                setError("");
              }}
              placeholder="查找关键词（如人名、地名、伏笔）"
              aria-label="查找关键词"
              autoFocus
            />
            <Input
              value={replacement}
              onChange={(event) => setReplacement(event.target.value)}
              placeholder="替换为（留空表示删除匹配词）"
              aria-label="替换为"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={caseId}
              className="flex items-center gap-2 text-xs text-muted-foreground"
            >
              <Switch
                id={caseId}
                checked={caseSensitive}
                onCheckedChange={setCaseSensitive}
              />
              区分大小写
            </label>
            <div className="flex items-center gap-2">
              {query ? (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {groups.length} 章 · {totalMatches} 处匹配
                </span>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  !query ||
                  !totalMatches ||
                  query === replacement ||
                  disabled ||
                  replacing
                }
                onClick={() => void runReplace()}
              >
                {replacing ? "替换中…" : "全部替换"}
              </Button>
            </div>
          </div>
          {error ? (
            <Alert className="px-3 py-2">
              <AlertDescription className="text-xs text-destructive">
                {error}
              </AlertDescription>
            </Alert>
          ) : null}
          {notice ? (
            <p role="status" className="text-xs text-muted-foreground">
              {notice}
            </p>
          ) : null}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {!query ? (
            <EmptyState
              icon="search"
              title="输入关键词开始查找"
              description="支持跨章节检索人名、设定词或片段，点击结果可直接跳到对应章节。"
              className="border-0 bg-transparent py-8"
            />
          ) : !groups.length ? (
            <EmptyState
              icon="search"
              title="没有找到匹配内容"
              description="换个关键词，或关闭「区分大小写」后再试。"
              className="border-0 bg-transparent py-8"
            />
          ) : (
            <div className="flex flex-col gap-4">
              {groups.map((group) => (
                <section
                  key={group.chapterId}
                  className="flex flex-col gap-1.5 rounded-lg border border-border/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      className="min-w-0 truncate text-left text-sm font-medium hover:underline"
                      onClick={() => {
                        onSelectChapter(group.chapterId);
                        onOpenChange(false);
                      }}
                    >
                      {group.chapterTitle}
                      <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
                        {group.matches.length} 处
                      </span>
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 shrink-0 px-2 text-xs"
                      disabled={query === replacement || disabled || replacing}
                      onClick={() =>
                        void runReplace(
                          new Set([group.chapterId]),
                          group.chapterTitle,
                        )
                      }
                    >
                      替换本章
                    </Button>
                  </div>
                  <ul className="flex flex-col gap-1">
                    {group.matches.slice(0, 20).map((item) => (
                      <li key={`${item.chapterId}:${item.start}`}>
                        <button
                          type="button"
                          className="w-full rounded px-2 py-1 text-left text-xs leading-relaxed text-muted-foreground hover:bg-(--board-hover)"
                          onClick={() => {
                            onSelectChapter(item.chapterId);
                            onOpenChange(false);
                          }}
                        >
                          <span>{item.before}</span>
                          <mark className="rounded-xs bg-primary/20 px-0.5 text-foreground">
                            {item.match}
                          </mark>
                          <span>{item.after}</span>
                        </button>
                      </li>
                    ))}
                    {group.matches.length > 20 ? (
                      <li className="px-2 py-0.5 text-[11px] text-muted-foreground">
                        本章还有 {group.matches.length - 20}{" "}
                        处匹配未展开（替换仍覆盖全部）。
                      </li>
                    ) : null}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
