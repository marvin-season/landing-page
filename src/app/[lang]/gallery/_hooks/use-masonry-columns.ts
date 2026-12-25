"use client";

import { useEffect, useRef, useState } from "react";
import type { GalleryDensity } from "../_types";

export type { GalleryDensity };

function columnsForWidth(width: number, density: GalleryDensity): number {
  if (density === "compact") {
    if (width >= 1440) return 6;
    if (width >= 1120) return 5;
    if (width >= 768) return 4;
    if (width >= 480) return 3;
    return 2;
  }

  if (width >= 1440) return 4;
  if (width >= 1024) return 3;
  if (width >= 560) return 2;
  return 1;
}

export function useMasonryColumns(
  density: GalleryDensity = "comfortable",
  defaultColumns = 3,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [columnCount, setColumnCount] = useState(defaultColumns);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const update = (width: number) => {
      if (width <= 0) return;
      const next = columnsForWidth(width, density);
      setColumnCount((prev) => (prev === next ? prev : next));
    };

    update(node.getBoundingClientRect().width);

    if (typeof ResizeObserver === "undefined") {
      const handleResize = () => update(node.getBoundingClientRect().width);
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) update(entry.contentRect.width);
    });
    observer.observe(node);

    return () => observer.disconnect();
  }, [density]);

  return { containerRef, columnCount };
}
