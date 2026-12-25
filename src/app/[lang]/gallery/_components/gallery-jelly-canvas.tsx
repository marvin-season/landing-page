"use client";

import { cn } from "@landing-page/utils";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createJellyEngine,
  type JellyEngine,
  type JellyImageSource,
} from "@/lib/gallery/jelly-engine";

export interface GalleryJellyCanvasProps {
  src: string;
  alt: string;
  range: number;
  elasticity: number;
  resetToken: number;
  onSound?: (strength: number) => void;
  onFallbackChange?: (reason: string | null) => void;
  onFallbackClick?: () => void;
}

function isSameOriginOrLocalUrl(src: string): boolean {
  if (src.startsWith("blob:") || src.startsWith("data:")) return true;
  if (typeof window === "undefined") return true;
  try {
    return (
      new URL(src, window.location.origin).origin === window.location.origin
    );
  } catch {
    return true;
  }
}

async function decodeImageUrl(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  if (typeof image.decode === "function") {
    try {
      await image.decode();
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        return image;
      }
    } catch {
      // Fall through to onload/onerror handling for formats decode() rejects.
    }
  }
  await new Promise<void>((resolve, reject) => {
    if (image.complete && image.naturalWidth > 0) {
      resolve();
      return;
    }
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("图片加载失败"));
  });
  return image;
}

async function loadCorsSafeImage(
  src: string,
  signal: AbortSignal,
): Promise<{ source: JellyImageSource; cleanup: () => void }> {
  if (isSameOriginOrLocalUrl(src)) {
    const image = await decodeImageUrl(src);
    return { source: image, cleanup: () => {} };
  }

  // Use a CORS fetch so browser non-CORS <img> cache entries from the masonry
  // grid cannot taint the WebGL/2D canvas.
  const response = await fetch(src, {
    mode: "cors",
    credentials: "omit",
    signal,
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = await decodeImageUrl(objectUrl);
    return {
      source: image,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

export function GalleryJellyCanvas({
  src,
  alt,
  range,
  elasticity,
  resetToken,
  onSound,
  onFallbackChange,
  onFallbackClick,
}: GalleryJellyCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<JellyEngine | null>(null);
  const onSoundRef = useRef(onSound);
  const onFallbackChangeRef = useRef(onFallbackChange);
  const aspectRef = useRef(0);

  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    "loading",
  );

  useEffect(() => {
    onSoundRef.current = onSound;
  }, [onSound]);

  useEffect(() => {
    onFallbackChangeRef.current = onFallbackChange;
  }, [onFallbackChange]);

  const fitCanvas = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const aspect = aspectRef.current;
    if (!stage || !canvas || !aspect) return;

    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;

    const displayWidth = Math.max(1, Math.min(width, height * aspect));
    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayWidth / aspect}px`;
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fitCanvas);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [fitCanvas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: JellyEngine | null = null;
    try {
      engine = createJellyEngine(canvas, {
        onSound: (strength) => onSoundRef.current?.(strength),
      });
      engineRef.current = engine;
    } catch {
      engineRef.current = null;
      setStatus("fallback");
      onFallbackChangeRef.current?.("当前浏览器不支持画布形变，已回退普通预览");
    }

    return () => {
      engine?.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setOptions({ range, elasticity });
  }, [range, elasticity]);

  useEffect(() => {
    if (resetToken === 0) return;
    engineRef.current?.reset();
  }, [resetToken]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const controller = new AbortController();
    let cancelled = false;
    setStatus("loading");
    onFallbackChangeRef.current?.(null);

    loadCorsSafeImage(src, controller.signal)
      .then(({ source, cleanup }) => {
        try {
          if (cancelled) return;
          const dims = engine.setSource(source);
          aspectRef.current = dims.width / dims.height;
          fitCanvas();
          requestAnimationFrame(fitCanvas);
          setStatus("ready");
        } finally {
          cleanup();
        }
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("fallback");
        onFallbackChangeRef.current?.(
          "当前图片不支持跨域像素读取，已回退为普通预览",
        );
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [src, fitCanvas]);

  return (
    <div
      ref={stageRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      {status === "loading" ? (
        <div
          aria-hidden="true"
          className="h-80 w-64 animate-pulse rounded-sm bg-muted sm:h-96 sm:w-80"
        />
      ) : null}

      {status === "fallback" ? (
        <div
          role="button"
          tabIndex={0}
          onClick={onFallbackClick}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onFallbackClick?.();
            }
          }}
          className="relative flex h-full w-full cursor-zoom-in items-center justify-center outline-none"
        >
          {/* biome-ignore lint/performance/noImgElement: fallback preview when cross-origin pixel access is blocked. */}
          <img
            src={src}
            alt={alt}
            className="block max-h-full max-w-full rounded-sm object-contain"
          />
        </div>
      ) : null}

      <canvas
        ref={canvasRef}
        aria-label={`${alt}（按住拖动图片，松手回弹）`}
        className={cn(
          "block touch-none select-none rounded-sm shadow-sm transition-opacity duration-200 cursor-grab active:cursor-grabbing",
          status === "ready"
            ? "opacity-100"
            : "pointer-events-none absolute opacity-0",
        )}
      />
    </div>
  );
}
