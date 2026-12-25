"use client";

import { Button, DsIcon } from "@landing-page/design-system";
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
    <figure className="group relative overflow-hidden rounded-sm bg-muted/50">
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
        className="relative block w-full cursor-zoom-in overflow-hidden text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
            className="block h-auto w-full object-cover transition-opacity duration-200 group-hover:opacity-90 motion-reduce:transition-none"
          />
        ) : (
          <video
            ref={videoRef}
            src={item.src}
            muted
            loop
            playsInline
            preload="metadata"
            className="block h-auto w-full object-cover transition-opacity duration-200 group-hover:opacity-90 motion-reduce:transition-none"
          />
        )}

        {item.kind === "video" ? (
          <span className="pointer-events-none absolute top-2 left-2 rounded-xs bg-background/80 px-1.5 py-0.5 text-xs font-medium text-foreground backdrop-blur-xs tabular-nums">
            {durationLabel ? `视频 ${durationLabel}` : "视频"}
          </span>
        ) : null}

        {item.source !== "static" ? (
          <span className="pointer-events-none absolute top-2 right-2 rounded-xs bg-background/80 px-1.5 py-0.5 text-xs text-muted-foreground backdrop-blur-xs">
            {item.source === "local-file" ? "本地" : "外链"}
          </span>
        ) : null}

        <figcaption className="pointer-events-none absolute right-2 bottom-2 left-2 flex items-center justify-between gap-2 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="max-w-full truncate rounded-xs bg-background/85 px-2 py-1 text-xs text-foreground backdrop-blur-sm">
            {item.title}
          </span>
        </figcaption>
      </div>

      {isRemovable ? (
        <div className="absolute right-2 bottom-2 z-10 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="移除本地媒体"
            className="size-7 rounded-xs bg-background/85 text-foreground backdrop-blur-sm hover:bg-background hover:text-destructive"
            onClick={(event) => {
              event.stopPropagation();
              onRemove?.(item.id);
            }}
          >
            <DsIcon name="trash-2" size="xs" />
          </Button>
        </div>
      ) : null}
    </figure>
  );
}
