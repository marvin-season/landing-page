"use client";

import {
  Button,
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DsIcon,
  Tag,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { formatDuration, formatFileSize } from "@/lib/gallery/media-utils";
import type { GalleryLightboxViewProps } from "../_types";

const SOURCE_LABELS = {
  static: "静态资源",
  "local-file": "本地导入",
  "external-url": "外部链接",
} as const;

export function GalleryLightboxView({
  item,
  currentIndex,
  totalCount,
  zoomed,
  onToggleZoom,
  onClose,
  onPrev,
  onNext,
  onRemove,
}: GalleryLightboxViewProps) {
  const open = item !== null;
  const hasSiblings = totalCount > 1;
  const sizeText = item ? formatFileSize(item.sizeBytes) : null;
  const durationText = item ? formatDuration(item.duration) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="z-110 bg-background/95 backdrop-blur-md" />
        <DialogPopup className="fixed inset-0 z-110 flex flex-col outline-none">
          <DialogTitle className="sr-only">
            {item ? item.title : "媒体预览"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {item
              ? `${item.albumLabel} · ${currentIndex + 1} / ${totalCount}`
              : "全屏灯箱预览"}
          </DialogDescription>

          {item ? (
            <>
              <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border/60 bg-background/80 px-4 py-3 backdrop-blur-sm sm:px-6">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                    {currentIndex + 1} / {totalCount}
                  </span>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {item.title}
                  </span>
                  <Tag
                    size="compact"
                    className="hidden shrink-0 sm:inline-flex"
                  >
                    {item.albumLabel}
                  </Tag>
                  <Tag
                    size="compact"
                    className="hidden shrink-0 md:inline-flex"
                  >
                    {SOURCE_LABELS[item.source]}
                  </Tag>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {item.kind === "image" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onToggleZoom}
                    >
                      {zoomed ? "适应屏幕" : "原始尺寸"}
                    </Button>
                  ) : null}

                  <Button variant="ghost" size="icon" asChild>
                    <a
                      href={item.src}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="在新标签页打开原资源"
                    >
                      <DsIcon name="external-link" size="sm" />
                    </a>
                  </Button>

                  {item.source !== "static" && onRemove ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="删除本地媒体"
                      className="hover:text-destructive"
                      onClick={() => onRemove(item.id)}
                    >
                      <DsIcon name="trash-2" size="sm" />
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="关闭预览"
                    onClick={onClose}
                  >
                    <DsIcon name="x" size="md" />
                  </Button>
                </div>
              </header>

              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
                {hasSiblings ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="上一项"
                    onClick={onPrev}
                    className="fixed top-1/2 left-3 z-20 -translate-y-1/2 bg-background/85 backdrop-blur-sm sm:left-6"
                  >
                    <DsIcon name="chevron-left" size="md" />
                  </Button>
                ) : null}

                {item.kind === "image" ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={onToggleZoom}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onToggleZoom();
                      }
                    }}
                    className={cn(
                      "flex items-center justify-center outline-none",
                      zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
                    )}
                  >
                    {/* biome-ignore lint/performance/noImgElement: supports dynamic scanned paths, IndexedDB blob URLs, and arbitrary external URLs. */}
                    <img
                      src={item.src}
                      alt={item.title}
                      className={cn(
                        "rounded-ds-card shadow-xl transition-all duration-200",
                        zoomed
                          ? "max-w-none"
                          : "max-h-[calc(100dvh-10rem)] max-w-[calc(100vw-6rem)] object-contain",
                      )}
                    />
                  </div>
                ) : (
                  <video
                    key={item.id}
                    src={item.src}
                    controls
                    autoPlay
                    playsInline
                    className="max-h-[calc(100dvh-10rem)] max-w-[calc(100vw-6rem)] rounded-ds-card bg-card shadow-xl outline-none"
                  />
                )}

                {hasSiblings ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="下一项"
                    onClick={onNext}
                    className="fixed top-1/2 right-3 z-20 -translate-y-1/2 bg-background/85 backdrop-blur-sm sm:right-6"
                  >
                    <DsIcon name="chevron-right" size="md" />
                  </Button>
                ) : null}
              </div>

              <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-background/80 px-4 py-2.5 text-xs text-muted-foreground backdrop-blur-sm sm:px-6">
                <div className="flex flex-wrap items-center gap-3">
                  <span>相册：{item.albumLabel}</span>
                  {item.width && item.height ? (
                    <span>
                      分辨率：{item.width} × {item.height}
                    </span>
                  ) : null}
                  {durationText ? <span>时长：{durationText}</span> : null}
                  {sizeText ? <span>大小：{sizeText}</span> : null}
                </div>
                <span className="hidden sm:inline">
                  方向键 ← / → 切换 · Esc 关闭
                </span>
              </footer>
            </>
          ) : null}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
