"use client";

import { Button, DsIcon } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import type { CSSProperties, MouseEvent } from "react";
import { useRef, useState } from "react";
import { formatDuration } from "@/lib/gallery/media-utils";
import type { GalleryMediaCardViewProps } from "../_types";

const SPOTLIGHT_MASK_GRADIENT =
  "radial-gradient(circle var(--spot-r, 120px) at var(--spot-x, 50%) var(--spot-y, 50%), transparent 0%, transparent 38%, black 100%)";

const SPOTLIGHT_VEIL_STYLE: CSSProperties = {
  maskImage: SPOTLIGHT_MASK_GRADIENT,
  WebkitMaskImage: SPOTLIGHT_MASK_GRADIENT,
};

export function GalleryMediaCardView({
  item,
  masked,
  onOpen,
  onRemove,
}: GalleryMediaCardViewProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const spotlightVeilRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const durationLabel = formatDuration(item.duration);
  const isRemovable = item.source !== "static" && Boolean(onRemove);

  const aspectStyle =
    item.width && item.height
      ? { aspectRatio: `${item.width} / ${item.height}` }
      : undefined;

  const updateSpotlight = (event: MouseEvent<HTMLDivElement>) => {
    if (!masked) return;
    const container = cardRef.current;
    const veil = spotlightVeilRef.current;
    if (!container || !veil) return;

    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const radius = Math.max(96, Math.min(rect.width * 0.48, 170));

    veil.style.setProperty("--spot-x", `${x}px`);
    veil.style.setProperty("--spot-y", `${y}px`);
    veil.style.setProperty("--spot-r", `${radius}px`);
  };

  const handleMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
    updateSpotlight(event);
    setHovered(true);
    if (item.kind === "video") {
      const video = videoRef.current;
      video?.play().catch(() => {
        // Ignore autoplay blocks on hover.
      });
    }
  };

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    updateSpotlight(event);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    if (item.kind === "video") {
      const video = videoRef.current;
      if (!video) return;
      video.pause();
      video.currentTime = 0;
    }
  };

  return (
    <figure className="group relative overflow-hidden rounded-sm bg-muted/50">
      <div
        ref={cardRef}
        role="button"
        tabIndex={0}
        onClick={() => onOpen(item.id)}
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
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
            className={cn(
              "block h-auto w-full object-cover transition-opacity duration-200 motion-reduce:transition-none",
              !masked && "group-hover:opacity-90",
            )}
          />
        ) : (
          <video
            ref={videoRef}
            src={item.src}
            muted
            loop
            playsInline
            preload="metadata"
            className={cn(
              "block h-auto w-full object-cover transition-opacity duration-200 motion-reduce:transition-none",
              !masked && "group-hover:opacity-90",
            )}
          />
        )}

        {masked ? (
          <>
            {/* Spotlight veil: opaque outside the cursor searchlight cone, transparent inside */}
            <div
              ref={spotlightVeilRef}
              aria-hidden="true"
              style={SPOTLIGHT_VEIL_STYLE}
              className="pointer-events-none absolute inset-0 bg-muted ring-1 ring-inset ring-border/60"
            />
            {/* Resting full-seal veil: fades smoothly out on hover to illuminate the spotlight */}
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 bg-muted ring-1 ring-inset ring-border/60 transition-opacity duration-300 ease-out motion-reduce:transition-none",
                hovered ? "opacity-0" : "opacity-100",
              )}
            />
          </>
        ) : null}

        {item.kind === "video" ? (
          <span
            className={cn(
              "pointer-events-none absolute top-2 left-2 z-10 rounded-xs bg-background/80 px-1.5 py-0.5 text-xs font-medium text-foreground backdrop-blur-xs tabular-nums transition-opacity duration-200",
              masked && !hovered ? "opacity-55" : "opacity-100",
            )}
          >
            {durationLabel ? `视频 ${durationLabel}` : "视频"}
          </span>
        ) : null}

        {item.source !== "static" ? (
          <span className="pointer-events-none absolute top-2 right-2 z-10 rounded-xs bg-background/80 px-1.5 py-0.5 text-xs text-muted-foreground backdrop-blur-xs">
            {item.source === "local-file" ? "本地" : "外链"}
          </span>
        ) : null}

        <figcaption className="pointer-events-none absolute right-2 bottom-2 left-2 z-10 flex items-center justify-between gap-2 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="max-w-full truncate rounded-xs bg-background/85 px-2 py-1 text-xs text-foreground backdrop-blur-sm">
            {item.title}
          </span>
        </figcaption>
      </div>

      {isRemovable ? (
        <div className="absolute right-2 bottom-2 z-20 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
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
