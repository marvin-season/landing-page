"use client";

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
  DsIcon,
} from "@landing-page/design-system";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import type { Novel } from "./model";
import { useNovelConfirm } from "./novel-confirm-dialog";
import { observeBookVersions, readBookVersion } from "./novel-local-store";

type VersionItem = {
  number: number;
  label: string;
  createdAt: number;
  count: number;
  title: string;
};
const dayFormat = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "long",
  day: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function ManuscriptPreview({ novel }: { novel: Novel }) {
  const settings = [
    ["文风", novel.style],
    ["大纲", novel.outline],
    ["写作技法", novel.skills?.join("、")],
    ["下一章要求", novel.chapterGoal],
    ["每章目标", `${novel.words} 字`],
    ["背景", novel.background?.summary],
    ["剧情摘要", novel.checkpoint?.summary],
  ];
  return (
    <div className="px-5 py-5 sm:px-8">
      <h3 className="break-words font-serif text-2xl leading-snug">
        {novel.title || "未命名小说"}
      </h3>
      <Collapsible className="my-4 rounded-lg bg-muted/40">
        <CollapsibleTrigger variant="flush" className="min-h-10">
          <SlidersHorizontal className="size-4 text-muted-foreground" />
          <CollapsibleTitle>创作设定与摘要</CollapsibleTitle>
          <CollapsibleChevron />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <dl className="space-y-3 px-4 pb-4 text-sm">
            {settings.map(
              ([label, value]) =>
                value && (
                  <div key={label}>
                    <dt className="mb-1 text-xs text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="whitespace-pre-wrap break-words leading-6">
                      {value}
                    </dd>
                  </div>
                ),
            )}
          </dl>
        </CollapsibleContent>
      </Collapsible>
      <div className="border-y border-border/60 divide-y divide-border/60">
        {novel.chapters.map((chapter) => (
          <Collapsible key={chapter.id}>
            <CollapsibleTrigger variant="flush" className="min-h-12 px-1">
              <DsIcon
                name="book-open"
                size="md"
                className="text-muted-foreground"
              />
              <CollapsibleTitle className="break-words font-serif text-base">
                {chapter.title}
              </CollapsibleTitle>
              <CollapsibleChevron />
            </CollapsibleTrigger>
            <CollapsibleContent>
              <p className="mx-auto max-w-prose whitespace-pre-wrap break-words px-1 pb-5 font-serif leading-8">
                {chapter.text}
              </p>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>
    </div>
  );
}

export function BookVersionsPanel({
  roomKey,
  onClose,
  onRestore,
  disabled,
  asCopy = false,
  embedded = false,
}: {
  roomKey: string;
  onClose: () => void;
  onRestore: (number: number) => Promise<void>;
  disabled: boolean;
  asCopy?: boolean;
  embedded?: boolean;
}) {
  const confirm = useNovelConfirm();
  const [limit, setLimit] = useState(20);
  const [rows, setRows] = useState<VersionItem[]>([]);
  const [selected, setSelected] = useState<VersionItem>();
  const [preview, setPreview] = useState<Novel>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const sub = observeBookVersions(roomKey, limit + 1).subscribe({
      next: setRows,
      error: () => setError("无法读取作品版本。"),
    });
    return () => sub.unsubscribe();
  }, [roomKey, limit]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    readBookVersion(roomKey, selected.number).then(
      ({ novel }) => {
        if (active) setPreview(novel);
      },
      () => {
        if (active) setError("无法读取该版本正文。");
      },
    );
    return () => {
      active = false;
    };
  }, [selected, roomKey]);
  async function restoreTarget(targetNumber: number) {
    if (pending || disabled) return;
    if (
      !asCopy &&
      !(await confirm({
        title: `恢复至 V${targetNumber}`,
        description: `恢复 V${targetNumber} 的整本内容和创作设定？当前版本仍可找回。`,
        confirmLabel: "确认恢复",
      }))
    )
      return;
    setPending(true);
    try {
      await onRestore(targetNumber);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "恢复失败，请重试。");
    } finally {
      setPending(false);
    }
  }
  const previousVersion = rows.length >= 2 ? rows[1] : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {selected ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-2.5">
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              setSelected(undefined);
              setError("");
            }}
          >
            <DsIcon name="arrow-left" size="md" data-icon="inline-start" />
            返回列表
          </Button>
          <span className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground">
            V{selected.number} · {selected.label} ·{" "}
            {dayFormat.format(selected.createdAt)}{" "}
            {timeFormat.format(selected.createdAt)}
          </span>
        </div>
      ) : !asCopy && previousVersion ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-muted/25 px-4 py-2 text-xs">
          <span className="truncate text-muted-foreground">
            上一版本：V{previousVersion.number} · {previousVersion.label}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 shrink-0 px-2.5 text-xs"
            disabled={disabled || pending}
            onClick={() => void restoreTarget(previousVersion.number)}
          >
            一键回退上一版
          </Button>
        </div>
      ) : null}
      {error && (
        <Alert className="mx-5 mt-3 w-auto">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div
        key={selected?.number ?? "list"}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {selected ? (
          preview ? (
            <ManuscriptPreview novel={preview} />
          ) : (
            !error && (
              <p className="p-8 text-center text-sm text-muted-foreground">
                正在读取版本…
              </p>
            )
          )
        ) : rows.length ? (
          <div className={embedded ? "px-2 pb-4 sm:px-3" : "px-3 pb-4 sm:px-6"}>
            {rows.slice(0, limit).map((row, index) => {
              const date = dayFormat.format(row.createdAt);
              const startsDay =
                index === 0 ||
                dayFormat.format(rows[index - 1].createdAt) !== date;
              return (
                <div key={row.number}>
                  {startsDay && (
                    <h3 className="px-2 pb-1 pt-4 text-xs font-medium text-muted-foreground">
                      {date}
                    </h3>
                  )}
                  <Button
                    variant="ghost"
                    className="group h-auto w-full justify-start gap-3 rounded-md px-2 py-2.5 text-left"
                    onClick={() => {
                      setPreview(undefined);
                      setError("");
                      setSelected(row);
                    }}
                  >
                    <span className="w-12 shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      {timeFormat.format(row.createdAt)}
                    </span>
                    <span className="min-w-0 flex-1 border-l border-border pl-3">
                      <span className="flex items-center gap-2 truncate font-medium">
                        <span className="truncate">{row.label}</span>
                        {index === 0 ? (
                          <span className="shrink-0 rounded bg-(--board-selected) px-1.5 py-0.5 text-[10px] font-normal text-(--board-ink)">
                            当前
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {row.title} · {row.count} 章
                      </span>
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">
                      V{row.number}
                    </span>
                    <DsIcon
                      name="chevron-right"
                      size="md"
                      className="shrink-0 text-muted-foreground group-hover:text-(--board-ink)"
                    />
                  </Button>
                </div>
              );
            })}
            {rows.length > limit && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 w-full"
                onClick={() => setLimit(limit + 20)}
              >
                更早的版本
              </Button>
            )}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">
            暂无可恢复的作品版本。
          </p>
        )}
      </div>
      {selected && (
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-border/60 bg-muted/25 px-5 py-3 sm:px-8">
          <p className="mr-auto min-w-32 flex-1 text-xs leading-5 text-muted-foreground">
            {disabled
              ? "请先处理草稿或等待当前操作结束。"
              : asCopy
                ? "原存档仍保留所有版本。"
                : "恢复将新增一个版本，当前内容仍可找回。"}
          </p>
          <Button
            size="sm"
            disabled={!preview || disabled || pending}
            onClick={() => void restoreTarget(selected.number)}
          >
            {pending ? "正在恢复…" : asCopy ? "另存为新作品" : "恢复此版本"}
          </Button>
        </footer>
      )}
    </div>
  );
}

export function BookVersionsDialog({
  roomKey,
  onClose,
  onRestore,
  disabled,
  asCopy = false,
}: {
  roomKey: string;
  onClose: () => void;
  onRestore: (number: number) => Promise<void>;
  disabled: boolean;
  asCopy?: boolean;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        data-creation-panel=""
        className="flex max-h-[85dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-5 py-4 pr-12 sm:px-8 sm:pr-14">
          <DialogTitle className="min-w-0 break-words font-serif text-xl">
            {asCopy ? "本机存档版本" : "作品版本"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {asCopy
              ? "选择一个本机版本预览并另存为新作品。"
              : "查看并恢复整本内容与创作设定。"}
          </DialogDescription>
        </DialogHeader>
        <BookVersionsPanel
          roomKey={roomKey}
          onClose={onClose}
          onRestore={onRestore}
          disabled={disabled}
          asCopy={asCopy}
        />
      </DialogContent>
    </Dialog>
  );
}
