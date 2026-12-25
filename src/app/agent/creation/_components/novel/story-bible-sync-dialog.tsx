"use client";

import { EmptyState } from "@landing-page/biz-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Spinner,
  Switch,
} from "@landing-page/design-system";
import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { creationRequest } from "@/lib/creation/client";
import type { CreationRoom } from "@/lib/creation/model";
import {
  applyStoryBibleUpdates,
  type StoryBibleSuggestion,
} from "@/lib/creation/story-bible-sync";
import { getBrowserFingerprint } from "./browser-fingerprint";
import type { Novel } from "./model";

export function StoryBibleSyncDialog({
  open,
  onOpenChange,
  room,
  novel,
  disabled,
  onRoomUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: CreationRoom;
  novel: Novel;
  disabled: boolean;
  onRoomUpdated?: (room: CreationRoom) => void;
}) {
  const [recentCount, setRecentCount] = useState(3);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [suggestion, setSuggestion] = useState<StoryBibleSuggestion | null>(
    null,
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setLoading(false);
      setError("");
    }
  }, [open]);

  const totalItems =
    (suggestion?.worldUpdates.length ?? 0) +
    (suggestion?.characterUpdates.length ?? 0);

  async function analyze() {
    if (!novel.chapters.length || loading || disabled) return;
    setError("");
    setLoading(true);
    setSuggestion(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const chapters = novel.chapters
        .slice(-recentCount)
        .filter((chapter) => chapter.text.trim())
        .map(({ title, text }) => ({ title, text }));
      if (!chapters.length) {
        setError("所选章节没有可分析的正文。");
        return;
      }
      const fingerprint = await getBrowserFingerprint().catch(() => undefined);
      const data = await creationRequest<{ suggestion: StoryBibleSuggestion }>(
        `rooms/${room.id}/sync-settings`,
        "POST",
        {
          chapters,
          checkpointSummary: novel.checkpoint?.summary,
          ...(fingerprint ? { fingerprint } : {}),
        },
        controller.signal,
      );
      setSuggestion(data.suggestion);
      setSelectedIds(
        new Set([
          ...data.suggestion.worldUpdates.map((item) => item.id),
          ...data.suggestion.characterUpdates.map((item) => item.id),
        ]),
      );
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(
        cause instanceof Error ? cause.message : "设定同步分析失败，请重试。",
      );
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setLoading(false);
    }
  }

  function toggleItem(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function applySelected() {
    if (!suggestion || !selectedIds.size || applying) return;
    setError("");
    setApplying(true);
    try {
      const nextConfig = applyStoryBibleUpdates(
        room.config,
        suggestion,
        selectedIds,
      );
      const data = await creationRequest<{ room: CreationRoom }>(
        `rooms/${room.id}`,
        "PATCH",
        {
          action: "configure",
          expectedVersion: room.version,
          config: nextConfig,
        },
      );
      onRoomUpdated?.(data.room);
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "应用设定更新失败，请重试。",
      );
    } finally {
      setApplying(false);
    }
  }

  const chapterScopeOptions = [1, 3, 5].filter(
    (count) => count === 1 || novel.chapters.length >= count,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!applying) onOpenChange(next);
      }}
    >
      <DialogContent
        data-creation-panel=""
        className="flex max-h-[min(85dvh,46rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3 pr-12 text-left">
          <DialogTitle className="text-base">
            动态设定同步（Story Bible）
          </DialogTitle>
          <DialogDescription className="text-xs">
            根据最新章节提炼已发生的世界事实与角色状态变化，勾选确认后才会写入设定。
          </DialogDescription>
        </DialogHeader>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>分析范围：</span>
            {chapterScopeOptions.map((count) => (
              <Button
                key={count}
                type="button"
                size="sm"
                variant={recentCount === count ? "soft" : "ghost"}
                className="h-7 px-2 text-xs"
                disabled={loading || applying}
                onClick={() => setRecentCount(count)}
              >
                最近 {count} 章
              </Button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={loading || applying || disabled || !novel.chapters.length}
            onClick={() => void analyze()}
          >
            {loading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Sparkles data-icon="inline-start" />
            )}
            {loading ? "分析中…" : suggestion ? "重新分析" : "生成设定建议"}
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {error ? (
            <Alert className="mb-3 px-3 py-2">
              <AlertDescription className="text-xs text-destructive">
                {error}
              </AlertDescription>
            </Alert>
          ) : null}

          {!suggestion && !loading ? (
            <EmptyState
              icon="book-open"
              title="对照正文同步故事设定"
              description="适合长篇续写数章后，快速把新揭晓的事实、地点变化与角色目标同步回世界设定。"
              className="border-0 bg-transparent py-8"
            />
          ) : loading ? (
            <p
              role="status"
              className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
            >
              <Spinner size="md" />
              正在对照近期章节提炼设定变化…
            </p>
          ) : suggestion ? (
            <div className="flex flex-col gap-3">
              {suggestion.summary ? (
                <p className="rounded-md bg-muted/40 px-3 py-2 text-xs leading-relaxed text-foreground">
                  {suggestion.summary}
                </p>
              ) : null}
              {totalItems === 0 ? (
                <EmptyState
                  icon="check"
                  title="当前设定与近期正文已基本一致"
                  description="没有发现需要更新的世界事实或角色状态字段。"
                  className="border-0 bg-transparent py-6"
                />
              ) : (
                <>
                  {suggestion.worldUpdates.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 rounded-lg border border-border/80 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">
                            世界设定 · {item.label}
                          </span>
                          {item.reason ? (
                            <span className="text-xs text-muted-foreground">
                              {item.reason}
                            </span>
                          ) : null}
                        </div>
                        <Switch
                          checked={selectedIds.has(item.id)}
                          onCheckedChange={() => toggleItem(item.id)}
                          aria-label={`勾选更新 ${item.label}`}
                        />
                      </div>
                      <div className="grid gap-2 text-xs sm:grid-cols-2">
                        <div className="rounded-md bg-muted/30 p-2">
                          <p className="mb-1 text-[11px] text-muted-foreground">
                            当前设定
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">
                            {item.before || "（空）"}
                          </p>
                        </div>
                        <div className="rounded-md bg-primary/5 p-2">
                          <p className="mb-1 text-[11px] text-foreground">
                            建议更新为
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                            {item.after}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {suggestion.characterUpdates.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 rounded-lg border border-border/80 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">
                            角色「{item.characterName}」· {item.label}
                          </span>
                          {item.reason ? (
                            <span className="text-xs text-muted-foreground">
                              {item.reason}
                            </span>
                          ) : null}
                        </div>
                        <Switch
                          checked={selectedIds.has(item.id)}
                          onCheckedChange={() => toggleItem(item.id)}
                          aria-label={`勾选更新 ${item.characterName} 的 ${item.label}`}
                        />
                      </div>
                      <div className="grid gap-2 text-xs sm:grid-cols-2">
                        <div className="rounded-md bg-muted/30 p-2">
                          <p className="mb-1 text-[11px] text-muted-foreground">
                            当前设定
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">
                            {item.before || "（空）"}
                          </p>
                        </div>
                        <div className="rounded-md bg-primary/5 p-2">
                          <p className="mb-1 text-[11px] text-foreground">
                            建议更新为
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed text-foreground">
                            {item.after}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          ) : null}
        </div>

        {suggestion && totalItems > 0 ? (
          <DialogFooter className="shrink-0 border-t border-border px-4 py-3">
            <span className="mr-auto text-xs text-muted-foreground tabular-nums">
              已选 {selectedIds.size} / {totalItems} 项更新
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={applying}
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              disabled={!selectedIds.size || applying}
              onClick={() => void applySelected()}
            >
              {applying ? <Spinner data-icon="inline-start" /> : null}
              应用已选更新
            </Button>
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
