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
  Input,
  Label,
} from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatDuration, formatFileSize } from "@/lib/gallery/media-utils";
import type { GalleryLightboxViewProps } from "../_types";

const FILMSTRIP_WINDOW_RADIUS = 12;

export function GalleryLightboxView({
  item,
  items,
  currentIndex,
  totalCount,
  zoomed,
  onToggleZoom,
  jellyMode,
  onToggleJellyMode,
  jellyRange,
  onJellyRangeChange,
  jellyElasticity,
  onJellyElasticityChange,
  jellySoundEnabled,
  onToggleJellySound,
  onResetJelly,
  jellyDisabled = false,
  jellyHint,
  jellyStageSlot,
  onSelectItem,
  onClose,
  onPrev,
  onNext,
  onRemove,
}: GalleryLightboxViewProps) {
  const activeThumbRef = useRef<HTMLDivElement | null>(null);
  const mainImgRef = useRef<HTMLImageElement | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const open = item !== null;
  const hasSiblings = totalCount > 1;
  const sizeText = item ? formatFileSize(item.sizeBytes) : null;
  const durationText = item ? formatDuration(item.duration) : null;

  const activeItemId = item?.id ?? null;
  const activeItemSrc = item?.src ?? null;

  const windowedThumbs = useMemo(() => {
    if (items.length <= FILMSTRIP_WINDOW_RADIUS * 2 + 1) return items;
    const center = Math.max(0, currentIndex);
    const start = Math.max(0, center - FILMSTRIP_WINDOW_RADIUS);
    const end = Math.min(items.length, center + FILMSTRIP_WINDOW_RADIUS + 1);
    return items.slice(start, end);
  }, [items, currentIndex]);

  useEffect(() => {
    if (!activeItemId) return;
    activeThumbRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeItemId]);

  useEffect(() => {
    if (!activeItemSrc || jellyMode) return;
    const img = mainImgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setImageLoaded(true);
    } else {
      setImageLoaded(false);
    }
  }, [activeItemSrc, jellyMode]);

  const metaParts: string[] = [];
  if (item) {
    metaParts.push(item.title);
    metaParts.push(item.albumLabel);
    if (item.width && item.height) {
      metaParts.push(`${item.width} × ${item.height}`);
    }
    if (durationText) metaParts.push(durationText);
    if (sizeText) metaParts.push(sizeText);
    if (item.viewCount && item.viewCount > 0) {
      metaParts.push(`${item.viewCount} 次查看`);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay className="z-110 bg-background/96 backdrop-blur-2xl" />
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
              <header className="flex shrink-0 items-center justify-between gap-4 px-4 py-3 sm:px-8">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {String(currentIndex + 1).padStart(2, "0")} /{" "}
                    {String(totalCount).padStart(2, "0")}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {metaParts.join(" · ")}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {item.kind === "image" ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-pressed={jellyMode}
                        onClick={onToggleJellyMode}
                        className={cn(
                          "h-8 gap-1.5 rounded-full px-3 text-xs transition-colors",
                          jellyMode
                            ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <DsIcon name="shapes" size="xs" />
                        <span>果冻</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onToggleZoom}
                        className="rounded-full px-3 text-xs text-muted-foreground hover:text-foreground"
                      >
                        {zoomed ? "适应" : "1:1"}
                      </Button>
                    </>
                  ) : null}

                  <Button
                    variant="ghost"
                    size="icon"
                    asChild
                    className="size-8 rounded-full text-muted-foreground hover:text-foreground"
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
                      className="size-8 rounded-full text-muted-foreground hover:text-destructive"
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
                    className="size-8 rounded-full text-muted-foreground hover:text-foreground"
                    onClick={onClose}
                  >
                    <DsIcon name="x" size="md" />
                  </Button>
                </div>
              </header>

              <div
                className={cn(
                  "relative flex min-h-0 flex-1 items-center justify-center px-12 py-2 sm:px-20",
                  item.kind === "image" && jellyMode
                    ? "overflow-hidden"
                    : "overflow-auto",
                )}
              >
                {hasSiblings ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="上一项"
                    onClick={onPrev}
                    className="fixed top-1/2 left-2 z-20 size-10 -translate-y-1/2 rounded-full text-muted-foreground hover:text-foreground sm:left-5"
                  >
                    <DsIcon name="chevron-left" size="lg" />
                  </Button>
                ) : null}

                {item.kind === "image" ? (
                  jellyMode && jellyStageSlot ? (
                    jellyStageSlot
                  ) : (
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
                        "relative flex items-center justify-center outline-none",
                        zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
                      )}
                    >
                      {!imageLoaded ? (
                        <div
                          aria-hidden="true"
                          className="h-80 w-64 animate-pulse rounded-sm bg-muted sm:h-96 sm:w-80"
                        />
                      ) : null}
                      {/* biome-ignore lint/performance/noImgElement: supports dynamic scanned paths, IndexedDB blob URLs, and arbitrary external URLs. */}
                      <img
                        ref={mainImgRef}
                        src={item.src}
                        alt={item.title}
                        onLoad={() => setImageLoaded(true)}
                        onError={() => setImageLoaded(true)}
                        className={cn(
                          "block rounded-sm transition-opacity duration-200",
                          imageLoaded
                            ? "opacity-100"
                            : "pointer-events-none absolute opacity-0",
                          zoomed
                            ? "max-w-none"
                            : "max-h-[calc(100dvh-10.5rem)] max-w-[calc(100vw-6rem)] object-contain",
                        )}
                      />
                    </div>
                  )
                ) : (
                  <video
                    key={item.id}
                    src={item.src}
                    poster={item.posterSrc}
                    controls
                    autoPlay
                    playsInline
                    className="max-h-[calc(100dvh-10.5rem)] max-w-[calc(100vw-6rem)] rounded-sm bg-muted/40 outline-none"
                  />
                )}

                {hasSiblings ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="下一项"
                    onClick={onNext}
                    className="fixed top-1/2 right-2 z-20 size-10 -translate-y-1/2 rounded-full text-muted-foreground hover:text-foreground sm:right-5"
                  >
                    <DsIcon name="chevron-right" size="lg" />
                  </Button>
                ) : null}
              </div>

              {item.kind === "image" && jellyMode ? (
                <div className="flex shrink-0 flex-col items-center gap-1.5 px-4 pt-1 pb-1 sm:px-8">
                  <div
                    role="toolbar"
                    aria-label="果冻手感调节"
                    className="flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-border/70 bg-background/85 px-4 py-1.5 shadow-sm backdrop-blur-xl sm:rounded-full"
                  >
                    <div className="flex items-center gap-2">
                      <Label
                        htmlFor="gallery-jelly-range"
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        影响范围
                      </Label>
                      <Input
                        id="gallery-jelly-range"
                        type="range"
                        min={0}
                        max={100}
                        value={jellyRange}
                        disabled={jellyDisabled}
                        onChange={(event) =>
                          onJellyRangeChange(event.currentTarget.valueAsNumber)
                        }
                        className="h-5 w-20 cursor-pointer border-0 px-0 py-0 accent-primary shadow-none sm:w-24 dark:bg-transparent"
                      />
                      <span className="w-6 text-right text-xs font-medium text-foreground tabular-nums">
                        {jellyRange}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Label
                        htmlFor="gallery-jelly-elasticity"
                        className="shrink-0 text-xs text-muted-foreground"
                      >
                        弹性
                      </Label>
                      <Input
                        id="gallery-jelly-elasticity"
                        type="range"
                        min={0}
                        max={100}
                        value={jellyElasticity}
                        disabled={jellyDisabled}
                        onChange={(event) =>
                          onJellyElasticityChange(
                            event.currentTarget.valueAsNumber,
                          )
                        }
                        className="h-5 w-20 cursor-pointer border-0 px-0 py-0 accent-primary shadow-none sm:w-24 dark:bg-transparent"
                      />
                      <span className="w-6 text-right text-xs font-medium text-foreground tabular-nums">
                        {jellyElasticity}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-px shrink-0 bg-border/80 sm:block"
                    />

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-pressed={jellySoundEnabled}
                        onClick={onToggleJellySound}
                        className={cn(
                          "h-7 gap-1.5 rounded-full px-2.5 text-xs transition-colors",
                          jellySoundEnabled
                            ? "text-foreground hover:bg-muted"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <DsIcon name="megaphone" size="xs" />
                        <span>{jellySoundEnabled ? "音效开" : "静音"}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={jellyDisabled}
                        onClick={onResetJelly}
                        className="h-7 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <DsIcon name="rotate-ccw" size="xs" />
                        <span>重置</span>
                      </Button>
                    </div>
                  </div>
                  <p className="text-center text-xs text-muted-foreground">
                    {jellyHint || "按住图片拖一拖，松手看它回弹"}
                  </p>
                </div>
              ) : null}

              {/* Interactive filmstrip thumbnail bar */}
              {hasSiblings ? (
                <footer className="flex shrink-0 justify-center px-4 py-3 sm:px-8">
                  <div className="flex max-w-full items-center gap-1.5 overflow-x-auto px-2 py-1">
                    {windowedThumbs.map((thumb) => {
                      const isActive = thumb.id === item.id;
                      return (
                        <div
                          key={thumb.id}
                          ref={isActive ? activeThumbRef : undefined}
                          role="button"
                          tabIndex={0}
                          aria-label={thumb.title}
                          onClick={() => onSelectItem(thumb.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onSelectItem(thumb.id);
                            }
                          }}
                          className={cn(
                            "relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-sm bg-muted transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-12",
                            isActive
                              ? "ring-2 ring-foreground ring-offset-2 ring-offset-background opacity-100"
                              : "opacity-45 hover:opacity-85",
                          )}
                        >
                          {thumb.kind === "image" || thumb.posterSrc ? (
                            // biome-ignore lint/performance/noImgElement: lightbox filmstrip thumbnail.
                            <img
                              src={
                                thumb.kind === "image"
                                  ? thumb.src
                                  : thumb.posterSrc
                              }
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <video
                              src={thumb.src}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </footer>
              ) : null}
            </>
          ) : null}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
