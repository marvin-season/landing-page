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
  DsIcon,
  Input,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { ArrowDown, ArrowUp, GripVertical, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { creationRequest } from "@/lib/creation/client";
import type { CreationRoom } from "@/lib/creation/model";
import { getBrowserFingerprint } from "./browser-fingerprint";
import {
  chapterTitle,
  type Novel,
  type PlannedChapter,
  reorderChapters,
} from "./model";

export function NovelOutlineDialog({
  open,
  onOpenChange,
  room,
  novel,
  disabled,
  ended,
  onSelectChapter,
  onApplyReorder,
  onSavePlannedChapters,
  onUsePlanForNext,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: CreationRoom;
  novel: Novel;
  disabled: boolean;
  ended: boolean;
  onSelectChapter: (chapterId: string) => void;
  onApplyReorder: (next: Novel) => Promise<boolean>;
  onSavePlannedChapters: (plans: PlannedChapter[]) => Promise<boolean>;
  onUsePlanForNext: (plan: PlannedChapter) => void;
}) {
  const [tab, setTab] = useState<"chapters" | "plans">(
    novel.chapters.length ? "chapters" : "plans",
  );
  const [draftOrder, setDraftOrder] = useState(novel.chapters);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [orderDirty, setOrderDirty] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);

  const [plans, setPlans] = useState<PlannedChapter[]>(
    novel.plannedChapters ?? [],
  );
  const [newTitle, setNewTitle] = useState("");
  const [newBrief, setNewBrief] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [generating, setGenerating] = useState(false);
  const [savingPlansCount, setSavingPlansCount] = useState(0);
  const savingPlans = savingPlansCount > 0;
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setDraftOrder(novel.chapters);
      setOrderDirty(false);
      setPlans(novel.plannedChapters ?? []);
      setError("");
    } else {
      abortRef.current?.abort();
      abortRef.current = null;
      setGenerating(false);
    }
  }, [novel.chapters, novel.plannedChapters, open]);

  function moveChapter(from: number, to: number) {
    if (from === to || to < 0 || to >= draftOrder.length) return;
    const reordered = reorderChapters(
      { ...novel, chapters: draftOrder },
      from,
      to,
    );
    setDraftOrder(reordered.chapters);
    setOrderDirty(true);
  }

  async function saveOrder() {
    if (!orderDirty || savingOrder || disabled) return;
    setSavingOrder(true);
    setError("");
    try {
      const ok = await onApplyReorder({ ...novel, chapters: draftOrder });
      if (ok) setOrderDirty(false);
      else setError("章节顺序未能保存，请稍后重试。");
    } finally {
      setSavingOrder(false);
    }
  }

  function plansEqual(
    a: readonly PlannedChapter[],
    b: readonly PlannedChapter[],
  ) {
    return (
      a.length === b.length &&
      a.every(
        (item, index) =>
          item.id === b[index]?.id &&
          item.title === b[index]?.title &&
          item.brief === b[index]?.brief,
      )
    );
  }

  async function commitPlans(next: PlannedChapter[]) {
    setPlans(next);
    setSavingPlansCount((count) => count + 1);
    setError("");
    try {
      const ok = await onSavePlannedChapters(next);
      if (!ok) setError("分章细纲未能保存，请重试。");
    } finally {
      setSavingPlansCount((count) => Math.max(0, count - 1));
    }
  }

  function addManualPlan() {
    if (!newBrief.trim()) {
      setError("请填写本章细纲内容。");
      return;
    }
    const nextNumber = novel.chapters.length + plans.length + 1;
    const title = newTitle.trim() || chapterTitle(nextNumber - 1);
    const next: PlannedChapter[] = [
      ...plans,
      { id: crypto.randomUUID(), title, brief: newBrief.trim() },
    ];
    setNewTitle("");
    setNewBrief("");
    void commitPlans(next);
  }

  async function generateAiPlans() {
    if (generating || ended || disabled) return;
    setError("");
    setGenerating(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const recentChapters = novel.chapters
        .slice(-3)
        .map(({ title, text }) => ({
          title,
          excerpt: text.length > 2500 ? text.slice(-2500) : text,
        }));
      const fingerprint = await getBrowserFingerprint().catch(() => undefined);
      const data = await creationRequest<{ chapters: PlannedChapter[] }>(
        `rooms/${room.id}/plan-outline`,
        "POST",
        {
          outline: novel.outline,
          style: novel.style,
          checkpointSummary: novel.checkpoint?.summary,
          recentChapters,
          existingPlans: plans.map(({ title, brief }) => ({ title, brief })),
          count: 3,
          nextChapterNumber: novel.chapters.length + plans.length + 1,
          requirements: aiNote.trim(),
          ...(fingerprint ? { fingerprint } : {}),
        },
        controller.signal,
      );
      setAiNote("");
      await commitPlans([...plans, ...data.chapters]);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "生成细纲失败。");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setGenerating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-creation-panel=""
        className="flex max-h-[min(85dvh,48rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0"
      >
        <Tabs
          value={tab}
          onValueChange={(value) =>
            setTab(value === "plans" ? "plans" : "chapters")
          }
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogHeader className="shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 pr-12 text-left">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-base">目录与分章细纲</DialogTitle>
              <DialogDescription className="sr-only">
                拖拽调整章节顺序，或规划未来章节的细纲卡片
              </DialogDescription>
              <TabsList className="h-8">
                <TabsTrigger value="chapters" className="h-6 px-2.5 text-xs">
                  章节目录（{draftOrder.length}）
                </TabsTrigger>
                <TabsTrigger value="plans" className="h-6 px-2.5 text-xs">
                  分章细纲（{plans.length}）
                </TabsTrigger>
              </TabsList>
            </div>
          </DialogHeader>

          {error ? (
            <Alert className="mx-4 mt-3 px-3 py-2">
              <AlertDescription className="text-xs text-destructive">
                {error}
              </AlertDescription>
            </Alert>
          ) : null}

          <TabsContent
            value="chapters"
            className="mt-0 flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {draftOrder.length ? (
                <ul className="flex flex-col gap-1.5">
                  {draftOrder.map((chapter, index) => (
                    <li
                      key={chapter.id}
                      draggable={!disabled && !savingOrder}
                      onDragStart={() => setDragIndex(index)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== index) {
                          moveChapter(dragIndex, index);
                        }
                        setDragIndex(null);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-2 text-sm transition-colors",
                        dragIndex === index && "opacity-50",
                      )}
                    >
                      <GripVertical
                        className="size-4 shrink-0 cursor-grab text-muted-foreground"
                        aria-hidden
                      />
                      <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                        {index + 1}.
                      </span>
                      <button
                        type="button"
                        className="min-w-0 flex-1 truncate text-left font-medium hover:underline"
                        onClick={() => {
                          onSelectChapter(chapter.id);
                          onOpenChange(false);
                        }}
                      >
                        {chapter.title}
                      </button>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {chapter.text.length.toLocaleString("zh-CN")} 字
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-7"
                          aria-label="上移一章"
                          disabled={index === 0 || disabled || savingOrder}
                          onClick={() => moveChapter(index, index - 1)}
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-7"
                          aria-label="下移一章"
                          disabled={
                            index === draftOrder.length - 1 ||
                            disabled ||
                            savingOrder
                          }
                          onClick={() => moveChapter(index, index + 1)}
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="book-open"
                  title="还没有已完成章节"
                  description="可以先切到「分章细纲」规划开篇前几章的剧情节拍。"
                  className="border-0 bg-transparent py-8"
                />
              )}
            </div>
            {orderDirty ? (
              <DialogFooter className="shrink-0 border-t border-border px-4 py-2.5">
                <span className="mr-auto text-xs text-muted-foreground">
                  已调整章序（默认编号会自动顺延，自定义章名保持不变）
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={savingOrder}
                  onClick={() => {
                    setDraftOrder(novel.chapters);
                    setOrderDirty(false);
                  }}
                >
                  还原
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={savingOrder || disabled}
                  onClick={() => void saveOrder()}
                >
                  {savingOrder ? <Spinner data-icon="inline-start" /> : null}
                  保存章序
                </Button>
              </DialogFooter>
            ) : null}
          </TabsContent>

          <TabsContent
            value="plans"
            className="mt-0 flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 rounded-lg border border-border/75 bg-muted/20 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-foreground">
                      AI 规划未来 3 章细纲
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      disabled={generating || ended || disabled || savingPlans}
                      onClick={() => void generateAiPlans()}
                    >
                      {generating ? (
                        <Spinner data-icon="inline-start" />
                      ) : (
                        <Sparkles data-icon="inline-start" />
                      )}
                      {generating ? "规划中…" : "生成 3 章细纲"}
                    </Button>
                  </div>
                  <Input
                    value={aiNote}
                    maxLength={500}
                    disabled={generating || ended || disabled}
                    placeholder="可选方向提示（如：接下来三章收束旧港线索，把两人矛盾推到顶点）"
                    aria-label="细纲规划方向"
                    onChange={(event) => setAiNote(event.target.value)}
                  />
                </div>

                {plans.length ? (
                  <ul className="flex flex-col gap-2.5">
                    {plans.map((plan, index) => (
                      <li
                        key={plan.id}
                        className="flex flex-col gap-2 rounded-lg border border-border/80 bg-card p-3"
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            value={plan.title}
                            maxLength={80}
                            disabled={disabled}
                            aria-label="细纲章名"
                            className="h-8 flex-1 font-medium"
                            onChange={(event) => {
                              const value = event.target.value;
                              setPlans((list) =>
                                list.map((item) =>
                                  item.id === plan.id
                                    ? { ...item, title: value }
                                    : item,
                                ),
                              );
                            }}
                            onBlur={() => {
                              if (
                                !plansEqual(plans, novel.plannedChapters ?? [])
                              ) {
                                void commitPlans(plans);
                              }
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="soft"
                            className="h-8 shrink-0 text-xs"
                            disabled={ended || disabled}
                            onClick={() => {
                              onUsePlanForNext(plan);
                              onOpenChange(false);
                            }}
                          >
                            填入下一章要求
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 shrink-0 text-muted-foreground"
                            data-creation-danger=""
                            aria-label={`删除细纲 ${plan.title}`}
                            disabled={disabled}
                            onClick={() =>
                              void commitPlans(
                                plans.filter((item) => item.id !== plan.id),
                              )
                            }
                          >
                            <DsIcon name="trash-2" size="sm" />
                          </Button>
                        </div>
                        <Textarea
                          rows={2}
                          maxLength={2000}
                          disabled={disabled}
                          value={plan.brief}
                          aria-label="细纲内容"
                          onChange={(event) => {
                            const value = event.target.value;
                            setPlans((list) =>
                              list.map((item) =>
                                item.id === plan.id
                                  ? { ...item, brief: value }
                                  : item,
                              ),
                            );
                          }}
                          onBlur={() => {
                            if (
                              !plansEqual(plans, novel.plannedChapters ?? [])
                            ) {
                              void commitPlans(plans);
                            }
                          }}
                        />
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          预计第 {novel.chapters.length + index + 1} 章
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    icon="sparkles"
                    title="还没有分章细纲"
                    description="可以让 AI 先规划接下来 3 章，或在下方手动添加细纲卡片。"
                    className="border-0 bg-transparent py-4"
                  />
                )}

                <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    手动添加细纲卡
                  </p>
                  <Input
                    value={newTitle}
                    maxLength={80}
                    disabled={savingPlans || disabled}
                    placeholder={`章名（留空默认第${novel.chapters.length + plans.length + 1}章）`}
                    aria-label="新细纲章名"
                    onChange={(event) => setNewTitle(event.target.value)}
                  />
                  <Textarea
                    rows={2}
                    maxLength={2000}
                    disabled={savingPlans || disabled}
                    value={newBrief}
                    placeholder="写下这一章的核心事件、人物冲突与结尾悬念…"
                    aria-label="新细纲内容"
                    onChange={(event) => setNewBrief(event.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingPlans || disabled || !newBrief.trim()}
                      onClick={addManualPlan}
                    >
                      <DsIcon name="plus" size="sm" data-icon="inline-start" />
                      添加细纲卡
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
