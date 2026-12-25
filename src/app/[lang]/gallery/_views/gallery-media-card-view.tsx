"use client";

import { Button, DsIcon, Tag } from "@landing-page/design-system";
import { useRef } from "react";
import { formatDuration } from "@/lib/gallery/media-utils";
import type { GalleryMediaCardViewProps } from "../_types";

export function GalleryMediaCardView({
  item,
  onOpen,
  onRemove,
}: GalleryMediaCardViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const durationLabel = formatDuration(item.duration);
  const isRemovable = item.source !== "static" && Boolean(onRemove);

  const aspectStyle =
    item.width && item.height
      ? { aspectRatio: `${item.width} / ${item.height}` }
      : undefined;

  const handleMouseEnter = () => {
    const video = videoRef.current;
    if (!video) return;
    video.play().catch(() => {
      // Ignore autoplay blocks on hover.
    });
  };

  const handleMouseLeave = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  };

  return (
    <article className="group relative overflow-hidden rounded-ds-card border border-border/70 bg-card transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(item.id)}
        onMouseEnter={item.kind === "video" ? handleMouseEnter : undefined}
        onMouseLeave={item.kind === "video" ? handleMouseLeave : undefined}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(item.id);
          }
        }}
        className="relative block w-full cursor-pointer overflow-hidden bg-muted/40 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={aspectStyle}
      >
        {item.kind === "image" ? (
          // biome-ignore lint/performance/noImgElement: supports dynamic scanned paths, IndexedDB blob URLs, and arbitrary external URLs.
          <img
            src={item.src}
            alt={item.title}
            width={item.width}
            height={item.height}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
          />
        ) : (
          <video
            ref={videoRef}
            src={item.src}
            muted
            loop
            playsInline
            preload="metadata"
            className="block h-auto w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
          />
        )}

        {item.kind === "video" ? (
          <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/80 px-2 py-0.5 text-xs font-medium text-foreground backdrop-blur-sm">
            <DsIcon name="monitor" size="xs" className="text-primary" />
            <span>{durationLabel ? `视频 · ${durationLabel}` : "视频"}</span>
          </span>
        ) : null}

        {item.source !== "static" ? (
          <span className="pointer-events-none absolute top-2.5 right-2.5">
            <Tag size="compact" className="bg-background/80 backdrop-blur-sm">
              {item.source === "local-file" ? "本地" : "外链"}
            </Tag>
          </span>
        ) : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-linear-to-t from-background/95 via-background/60 to-transparent px-3 pt-10 pb-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">
              {item.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {item.albumLabel}
            </p>
          </div>
          {item.width && item.height ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              {item.width}×{item.height}
            </span>
          ) : null}
        </div>
      </div>

      {isRemovable ? (
        <div className="absolute right-2 bottom-2 z-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="删除本地媒体"
            className="size-7 bg-background/85 backdrop-blur-sm hover:text-destructive"
            onClick={(event) => {
              event.stopPropagation();
              onRemove?.(item.id);
            }}
          >
            <DsIcon name="trash-2" size="xs" />
          </Button>
        </div>
      ) : null}
    </article>
  );
}
