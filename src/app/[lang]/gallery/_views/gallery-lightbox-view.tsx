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
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { formatDuration, formatFileSize } from "@/lib/gallery/media-utils";
import type { GalleryLightboxViewProps } from "../_types";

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

  const metaParts: string[] = [];
  if (item) {
    metaParts.push(item.title);
    metaParts.push(item.albumLabel);
    if (item.width && item.height) {
      metaParts.push(`${item.width} × ${item.height}`);
    }
    if (durationText) metaParts.push(durationText);
    if (sizeText) metaParts.push(sizeText);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="z-110 bg-background/98" />
        <DialogPopup className="fixed inset-0 z-110 flex flex-col outline-none">
          <DialogTitle className="sr-only">
            {item ? item.title : "媒体预览"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {item
              ? `${item.albumLabel} · ${currentIndex + 1} / ${totalCount}`
              : "全屏预览"}
          </DialogDescription>

          {item ? (
            <>
              <header className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-8">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {String(currentIndex + 1).padStart(2, "0")} /{" "}
                  {String(totalCount).padStart(2, "0")}
                </span>

                <div className="flex items-center gap-1">
                  {item.kind === "image" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onToggleZoom}
                      className="rounded-md px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {zoomed ? "适应" : "1:1"}
                    </Button>
                  ) : null}

                  <Button
                    variant="ghost"
                    size="icon"
                    asChild
                    className="size-8 rounded-md text-muted-foreground hover:text-foreground"
                  >
                    <a
                      href={item.src}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="在新标签页打开"
                    >
                      <DsIcon name="external-link" size="sm" />
                    </a>
                  </Button>

                  {item.source !== "static" && onRemove ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="移除本地媒体"
                      className="size-8 rounded-md text-muted-foreground hover:text-destructive"
                      onClick={() => onRemove(item.id)}
                    >
                      <DsIcon name="trash-2" size="sm" />
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="关闭"
                    className="size-8 rounded-md text-muted-foreground hover:text-foreground"
                    onClick={onClose}
                  >
                    <DsIcon name="x" size="md" />
                  </Button>
                </div>
              </header>

              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto px-12 py-2 sm:px-20">
                {hasSiblings ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="上一项"
                    onClick={onPrev}
                    className="fixed top-1/2 left-2 z-20 size-10 -translate-y-1/2 rounded-md text-muted-foreground hover:text-foreground sm:left-5"
                  >
                    <DsIcon name="chevron-left" size="lg" />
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
                        "block transition-opacity duration-150",
                        zoomed
                          ? "max-w-none"
                          : "max-h-[calc(100dvh-7.5rem)] max-w-[calc(100vw-6rem)] object-contain",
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
                    className="max-h-[calc(100dvh-7.5rem)] max-w-[calc(100vw-6rem)] bg-muted/40 outline-none"
                  />
                )}

                {hasSiblings ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="下一项"
                    onClick={onNext}
                    className="fixed top-1/2 right-2 z-20 size-10 -translate-y-1/2 rounded-md text-muted-foreground hover:text-foreground sm:right-5"
                  >
                    <DsIcon name="chevron-right" size="lg" />
                  </Button>
                ) : null}
              </div>

              <footer className="flex shrink-0 items-center justify-center px-4 py-3 text-center sm:px-8">
                <p className="truncate text-xs text-muted-foreground tabular-nums">
                  {metaParts.join(" · ")}
                </p>
              </footer>
            </>
          ) : null}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
