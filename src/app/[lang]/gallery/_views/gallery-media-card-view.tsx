"use client";

import { Button, DsIcon } from "@landing-page/design-system";
import { cn } from "@landing-page/utils";
import type { CSSProperties, MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/gallery/media-utils";
import type { GalleryMediaCardViewProps } from "../_types";

// Inverted alpha mask for sharp spotlight layer: opaque inside the beam, transparent outside.
const SPOTLIGHT_REVEAL_MASK =
  "radial-gradient(circle var(--spot-r, 130px) at var(--spot-x, 50%) var(--spot-y, 50%), black 0%, black 42%, transparent 100%)";

// Cutout alpha mask for video veil overlay when no poster is available.
const VIDEO_VEIL_MASK =
  "radial-gradient(circle var(--spot-r, 130px) at var(--spot-x, 50%) var(--spot-y, 50%), transparent 0%, transparent 40%, black 100%)";

const SPOTLIGHT_REVEAL_STYLE: CSSProperties = {
  maskImage: SPOTLIGHT_REVEAL_MASK,
  WebkitMaskImage: SPOTLIGHT_REVEAL_MASK,
};

const VIDEO_VEIL_STYLE: CSSProperties = {
  maskImage: VIDEO_VEIL_MASK,
  WebkitMaskImage: VIDEO_VEIL_MASK,
};

export function GalleryMediaCardView({
  item,
  masked,
  priority = false,
  onOpen,
  onRemove,
}: GalleryMediaCardViewProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const spotlightLayerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [mediaLoaded, setMediaLoaded] = useState(false);

  const durationLabel = formatDuration(item.duration);
  const isRemovable = item.source !== "static" && Boolean(onRemove);
  const hasPosterVideo = item.kind === "video" && Boolean(item.posterSrc);
  const usesImageElement = item.kind === "image" || hasPosterVideo;
  const posterOrImageSrc =
    item.kind === "image" ? item.src : (item.posterSrc ?? "");

  // Handle images already decoded in browser cache before hydration.
  useEffect(() => {
    if (!usesImageElement || !posterOrImageSrc) return;
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setMediaLoaded(true);
    } else {
      setMediaLoaded(false);
    }
  }, [posterOrImageSrc, usesImageElement]);

  const aspectStyle =
    item.width && item.height
      ? { aspectRatio: `${item.width} / ${item.height}` }
      : { aspectRatio: item.kind === "video" ? "4 / 3" : "3 / 4" };

  const updateSpotlight = (event: MouseEvent<HTMLDivElement>) => {
    if (!masked) return;
    const container = cardRef.current;
    const layer = spotlightLayerRef.current;
    if (!container || !layer) return;

    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const radius = Math.max(105, Math.min(rect.width * 0.52, 185));

    layer.style.setProperty("--spot-x", `${x}px`);
    layer.style.setProperty("--spot-y", `${y}px`);
    layer.style.setProperty("--spot-r", `${radius}px`);
  };

  const handleMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
    updateSpotlight(event);
    setHovered(true);
    if (item.kind === "video" && !hasPosterVideo) {
      videoRef.current?.play().catch(() => {
        // Ignore autoplay blocks on hover.
      });
    }
  };

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    updateSpotlight(event);
  };

  const handleMouseLeave = () => {
    setHovered(false);
    if (item.kind === "video" && !hasPosterVideo) {
      const video = videoRef.current;
      if (!video) return;
      video.pause();
      video.currentTime = 0;
    }
  };

  return (
    <figure className="group relative overflow-hidden rounded-lg bg-muted/60 shadow-xs transition-shadow duration-300 hover:shadow-md">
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
        {/* Skeleton placeholder while media is downloading */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 flex flex-col justify-end bg-muted p-3 transition-opacity duration-300 motion-reduce:transition-none",
            mediaLoaded ? "opacity-0" : "animate-pulse opacity-100",
          )}
        >
          <div className="h-2.5 w-16 rounded-full bg-border/70" />
        </div>

        {usesImageElement ? (
          <>
            {/* Base visual: lightweight image or WebP video poster; translucent Gaussian blur when masked */}
            {/* biome-ignore lint/performance/noImgElement: supports dynamic scanned paths, IndexedDB blob URLs, and signed cloud URLs. */}
            <img
              ref={imgRef}
              src={posterOrImageSrc}
              alt={item.title}
              width={item.width}
              height={item.height}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "low"}
              decoding="async"
              onLoad={() => setMediaLoaded(true)}
              onError={() => setMediaLoaded(true)}
              className={cn(
                "block h-full w-full object-cover transition-all duration-300 motion-reduce:transition-none",
                mediaLoaded ? "opacity-100" : "opacity-0",
                masked ? "scale-105 blur-lg" : "group-hover:brightness-95",
              )}
            />

            {/* Unmasked video hover preview: streams only while hovered */}
            {!masked && hasPosterVideo && hovered ? (
              <video
                src={item.src}
                poster={item.posterSrc}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="pointer-events-none absolute inset-0 block h-full w-full object-cover"
              />
            ) : null}

            {masked ? (
              <>
                {/* Whisper-thin tint over Gaussian blur for a translucent, faintly-glimpsed veil */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-0 bg-background/15 ring-1 ring-inset ring-border/30 transition-opacity duration-300",
                    mediaLoaded ? "opacity-100" : "opacity-0",
                  )}
                />

                {/* Sharp image or live muted video revealed exclusively inside the cursor searchlight cone */}
                <div
                  ref={spotlightLayerRef}
                  aria-hidden="true"
                  style={SPOTLIGHT_REVEAL_STYLE}
                  className={cn(
                    "pointer-events-none absolute inset-0 transition-opacity duration-300 ease-out motion-reduce:transition-none",
                    hovered && mediaLoaded ? "opacity-100" : "opacity-0",
                  )}
                >
                  {hovered ? (
                    hasPosterVideo ? (
                      <video
                        src={item.src}
                        poster={item.posterSrc}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        className="block h-full w-full object-cover"
                      />
                    ) : (
                      /* biome-ignore lint/performance/noImgElement: reuses cached bitmap on hover for spotlight reveal without duplicating at rest. */
                      <img
                        src={posterOrImageSrc}
                        alt=""
                        width={item.width}
                        height={item.height}
                        decoding="async"
                        className="block h-full w-full object-cover"
                      />
                    )
                  ) : null}
                </div>
              </>
            ) : null}
          </>
        ) : (
          <>
            <video
              ref={videoRef}
              src={item.src}
              muted
              loop
              playsInline
              preload="metadata"
              onLoadedData={() => setMediaLoaded(true)}
              onError={() => setMediaLoaded(true)}
              className={cn(
                "block h-full w-full object-cover transition-opacity duration-300",
                mediaLoaded ? "opacity-100" : "opacity-0",
              )}
            />
            {masked ? (
              <>
                <div
                  ref={spotlightLayerRef}
                  aria-hidden="true"
                  style={VIDEO_VEIL_STYLE}
                  className="pointer-events-none absolute inset-0 bg-background/20 backdrop-blur-lg ring-1 ring-inset ring-border/30"
                />
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-0 bg-background/20 backdrop-blur-lg ring-1 ring-inset ring-border/30 transition-opacity duration-300 ease-out motion-reduce:transition-none",
                    hovered ? "opacity-0" : "opacity-100",
                  )}
                />
              </>
            ) : null}
          </>
        )}

        {item.kind === "video" ? (
          <span className="pointer-events-none absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium text-foreground backdrop-blur-md tabular-nums">
            <span>{durationLabel ? `视频 · ${durationLabel}` : "视频"}</span>
          </span>
        ) : null}

        {item.source === "local-file" || item.source === "external-url" ? (
          <span className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-full bg-background/80 px-2 py-0.5 text-xs text-muted-foreground backdrop-blur-md">
            {item.source === "local-file" ? "本地" : "外链"}
          </span>
        ) : null}

        <figcaption className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-10 flex items-center justify-between gap-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <span className="max-w-full truncate rounded-full bg-background/85 px-2.5 py-1 text-xs font-medium text-foreground shadow-xs backdrop-blur-md">
            {item.title}
            {item.viewCount && item.viewCount > 0
              ? ` · ${item.viewCount} 次`
              : ""}
          </span>
        </figcaption>
      </div>

      {isRemovable ? (
        <div className="absolute right-2.5 bottom-2.5 z-20 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="移除本地媒体"
            className="size-7 rounded-full bg-background/85 text-foreground shadow-xs backdrop-blur-md hover:bg-background hover:text-destructive"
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
