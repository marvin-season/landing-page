"use client";

import { EmptyState } from "@landing-page/biz-ui";
import {
  Alert,
  AlertDescription,
  Button,
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTitle,
  CollapsibleTrigger,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DsIcon,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { Download } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { downloadText } from "@/lib/creation/client";
import { BookVersionsPanel } from "./book-versions-dialog";
import { useReusePrompt } from "./chapter-prompt-reuse";
import { NovelHistoryDetail } from "./novel-history-detail";
import {
  exportNovelHistory,
  type HistoryContent,
  type HistoryCursor,
  type HistorySummary,
  observeNovelHistory,
  readNovelHistory,
} from "./novel-history-store";
import { NovelComposerThinking } from "./novel-tool-trace";
import { thinkingHistoryPhase } from "./thinking-history";
import { useThinkingHistoryWorkspace } from "./thinking-history-context";

const dayFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long" });
const timeFormat = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function statusLabel(status: HistorySummary["status"], incomplete?: boolean) {
  if (status === "running") return "进行中";
  if (status === "completed") return incomplete ? "未写完" : "完成";
  if (status === "cancelled") return "已停止";
  return "失败";
}

function HistoryRow({
  entry,
  pending,
  disabled,
  onOpen,
  onReuse,
}: {
  entry: HistorySummary;
  pending: boolean;
  disabled: boolean;
  onOpen: (entry: HistorySummary) => void;
  onReuse: (text: string) => void;
}) {
  const question = entry.question?.trim() ?? "";
  const hasProse =
    entry.status === "completed" ||
    entry.phase === "writing" ||
    Boolean(entry.answer?.includes("撰写"));

  const resultButton =
    entry.hasResult && entry.status !== "running" ? (
      <Button
        type="button"
        size="sm"
        variant="soft"
        className="mr-1.5 h-7 shrink-0 px-2 text-xs"
        disabled={disabled}
        onClick={() => onOpen(entry)}
      >
        {pending ? <Spinner data-icon="inline-start" /> : null}
        查看结果
      </Button>
    ) : null;

  if (entry.kind === "chapter-save") {
    return (
      <div className="flex items-center justify-between gap-1 rounded-md hover:bg-(--board-hover)">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-2 py-1.5">
          <p className="wrap-anywhere text-sm font-medium leading-snug">
            {entry.label}
          </p>
          <time className="text-[11px] text-muted-foreground tabular-nums">
            {timeFormat.format(entry.createdAt)}
          </time>
        </div>
        {resultButton}
      </div>
    );
  }

  return (
    <Collapsible>
      <div className="flex items-center gap-1 rounded-md hover:bg-(--board-hover)">
        <CollapsibleTrigger
          type="button"
          variant="flush"
          className="min-w-0 flex-1 gap-2 rounded-md px-2 py-1.5"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
              <CollapsibleTitle className="max-w-full flex-none wrap-anywhere text-sm leading-snug">
                {entry.label}
              </CollapsibleTitle>
              <span
                className={cn(
                  "shrink-0 text-[11px] font-normal text-muted-foreground",
                  entry.status === "failed" && "text-destructive",
                  entry.status === "running" && "text-primary",
                )}
              >
                {statusLabel(entry.status, entry.incomplete)}
              </span>
            </div>
            <div className="flex min-w-0 items-baseline gap-2 text-[11px] font-normal text-muted-foreground">
              <time className="shrink-0 tabular-nums">
                {timeFormat.format(entry.createdAt)}
              </time>
              <span className="truncate">{question || "未填写写作要求"}</span>
            </div>
          </div>
          <CollapsibleChevron />
        </CollapsibleTrigger>
        {resultButton}
      </div>
      <CollapsibleContent>
        <div className="mx-1.5 mb-2 flex flex-col gap-2 rounded-md bg-muted/35 p-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-[11px] text-muted-foreground">写作要求</p>
              <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-snug">
                {question || "未填写写作要求"}
              </p>
            </div>
            {question ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => onReuse(question)}
              >
                填入
              </Button>
            ) : null}
          </div>
          {entry.answer?.trim() ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {entry.answer}
            </p>
          ) : null}
          {entry.error ? (
            <p className="text-xs text-destructive">{entry.error}</p>
          ) : null}
          <NovelComposerThinking
            active={false}
            defaultOpen={false}
            label="构思步骤"
            tools={entry.tools}
            phase={
              entry.status === "running"
                ? (entry.phase ?? "preparing")
                : thinkingHistoryPhase({ ...entry, status: entry.status })
            }
            hasProse={hasProse}
            compact
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function NovelThinkingHistoryButton({
  className,
}: {
  className?: string;
} = {}) {
  const workspace = useThinkingHistoryWorkspace();
  const roomKey = workspace?.roomKey;
  const [pages, setPages] = useState<HistoryCursor[]>([]);
  const cursor = pages.at(-1);
  const [page, setPage] = useState<{
    entries: HistorySummary[];
    next?: HistoryCursor;
  }>();
  const [detail, setDetail] = useState<{
    entry: HistorySummary;
    content: HistoryContent;
  }>();
  const [request, setRequest] = useState<
    { kind: "result"; id: string } | { kind: "export" }
  >();
  const requesting = Boolean(request);
  const [error, setError] = useState("");
  const entries = page?.entries ?? [];
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"history" | "versions">("history");
  const [blocked, setBlocked] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const previousScroll = useRef(0);
  const reusePrompt = useReusePrompt();
  useEffect(() => {
    if (!open || !roomKey) return;
    const subscription = observeNovelHistory(roomKey, cursor).subscribe({
      next: setPage,
      error: () => setError("无法读取本机历史。"),
    });
    return () => subscription.unsubscribe();
  }, [cursor, open, roomKey]);

  useLayoutEffect(() => {
    if (open && !detail && viewport.current)
      viewport.current.scrollTop = previousScroll.current;
  }, [detail, open]);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      previousScroll.current = 0;
      setTab("history");
      setBlocked(false);
      setPages([]);
      setPage(undefined);
      setDetail(undefined);
      setError("");
    }
  }

  async function openDetail(entry: HistorySummary) {
    if (!roomKey || requesting) return;
    setRequest({ kind: "result", id: entry.id });
    setError("");
    try {
      const content = await readNovelHistory(roomKey, entry.id);
      if (!content) throw new Error();
      previousScroll.current = viewport.current?.scrollTop ?? 0;
      setDetail({ entry, content });
    } catch {
      setError("无法读取本轮结果。");
    } finally {
      setRequest(undefined);
    }
  }

  async function downloadHistory() {
    if (!roomKey || requesting) return;
    setRequest({ kind: "export" });
    setError("");
    try {
      const archive = await exportNovelHistory(roomKey);
      downloadText("小说创作历史.json", archive);
    } catch {
      setError("历史导出失败，请重试。");
    } finally {
      setRequest(undefined);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next || !requesting) changeOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="历史与版本"
          title="历史与版本"
          className={cn(className)}
        >
          <DsIcon name="history" size="md" data-icon="inline-start" />
          <span className="hidden sm:inline">历史与版本</span>
        </Button>
      </DialogTrigger>
      <DialogContent
        data-creation-panel=""
        className={cn(
          "flex max-h-[min(85dvh,44rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0",
          detail && "h-[min(90dvh,52rem)] max-h-[min(90dvh,52rem)] max-w-6xl",
        )}
      >
        {workspace && detail ? (
          <NovelHistoryDetail
            key={detail.entry.id}
            workspace={workspace}
            entry={detail.entry}
            content={detail.content}
            onBack={() => setDetail(undefined)}
            onStaged={() => changeOpen(false)}
          />
        ) : (
          <Tabs
            value={tab}
            onValueChange={(value) =>
              setTab(value === "versions" ? "versions" : "history")
            }
            className="flex min-h-0 flex-1 flex-col"
          >
            <DialogHeader className="shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5 pr-12 text-left sm:px-4 sm:pr-14">
              <div className="flex min-w-0 items-center gap-3">
                <DialogTitle className="text-base">历史与版本</DialogTitle>
                <DialogDescription className="sr-only">
                  查看修改记录与整本作品快照
                </DialogDescription>
                {workspace?.restoreVersion ? (
                  <TabsList className="h-8">
                    <TabsTrigger value="history" className="h-6 px-2.5 text-xs">
                      修改记录
                    </TabsTrigger>
                    <TabsTrigger
                      value="versions"
                      className="h-6 px-2.5 text-xs"
                    >
                      整本快照
                    </TabsTrigger>
                  </TabsList>
                ) : null}
              </div>
              {tab === "history" && roomKey && entries.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0"
                  disabled={requesting}
                  onClick={() => void downloadHistory()}
                >
                  {request?.kind === "export" ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <Download data-icon="inline-start" />
                  )}
                  导出历史
                </Button>
              ) : null}
            </DialogHeader>

            <TabsContent
              value="history"
              className="mt-0 flex min-h-0 flex-1 flex-col"
            >
              <div
                ref={viewport}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-1.5 sm:px-3"
              >
                {error || workspace?.error ? (
                  <Alert className="my-2 px-3 py-2">
                    <AlertDescription className="text-destructive">
                      {error || workspace?.error}
                    </AlertDescription>
                  </Alert>
                ) : null}
                {blocked ? (
                  <p
                    role="status"
                    className="px-2 py-2 text-xs text-muted-foreground"
                  >
                    当前无法填入。正在生成、导入，或故事已结束时请稍后再试。
                  </p>
                ) : null}
                {roomKey && !page && !error ? (
                  <p
                    role="status"
                    className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
                  >
                    <Spinner size="md" />
                    正在读取历史…
                  </p>
                ) : entries.length ? (
                  <ul className="flex flex-col">
                    {entries.map((entry, index) => {
                      const day = dayFormat.format(entry.createdAt);
                      const previous = entries[index - 1];
                      return (
                        <Fragment key={entry.id}>
                          {!previous ||
                          dayFormat.format(previous.createdAt) !== day ? (
                            <li className="border-b border-border/70 px-2 pt-2 pb-1 text-[11px] font-medium text-muted-foreground">
                              {day}
                            </li>
                          ) : null}
                          <li>
                            <HistoryRow
                              entry={entry}
                              disabled={requesting}
                              pending={
                                request?.kind === "result" &&
                                request.id === entry.id
                              }
                              onOpen={(saved) => void openDetail(saved)}
                              onReuse={(text) => {
                                if (reusePrompt(text)) changeOpen(false);
                                else setBlocked(true);
                              }}
                            />
                          </li>
                        </Fragment>
                      );
                    })}
                  </ul>
                ) : !error ? (
                  <EmptyState
                    icon="history"
                    title="还没有创作记录"
                    description="保存正文后，版本会记录在这里。"
                    className="border-0 bg-transparent py-8"
                  />
                ) : null}
              </div>

              {pages.length || page?.next ? (
                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-3 py-1.5 sm:px-4">
                  <nav
                    aria-label="创作历史分页"
                    className="flex items-center gap-1"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="上一页"
                      title="上一页"
                      disabled={!pages.length || requesting}
                      onClick={() => {
                        setPage(undefined);
                        setPages((value) => value.slice(0, -1));
                      }}
                    >
                      <DsIcon name="chevron-left" size="md" />
                    </Button>
                    <span className="px-1 text-xs text-muted-foreground tabular-nums">
                      第 {pages.length + 1} 页
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="下一页"
                      title="下一页"
                      disabled={!page?.next || requesting}
                      onClick={() => {
                        if (!page?.next) return;
                        const next = page.next;
                        setPage(undefined);
                        setPages((value) => [...value, next]);
                      }}
                    >
                      <DsIcon name="chevron-right" size="md" />
                    </Button>
                  </nav>
                </div>
              ) : null}
            </TabsContent>
            {roomKey && workspace?.restoreVersion ? (
              <TabsContent
                value="versions"
                className="mt-0 flex min-h-0 flex-1 flex-col"
              >
                <BookVersionsPanel
                  embedded
                  roomKey={roomKey}
                  onClose={() => changeOpen(false)}
                  onRestore={workspace.restoreVersion}
                  disabled={Boolean(workspace.restoreVersionDisabled)}
                />
              </TabsContent>
            ) : null}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
