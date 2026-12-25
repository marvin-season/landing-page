"use client";

import { useEffect, useRef, useState } from "react";

function columnsForWidth(width: number): number {
  if (width >= 1440) return 5;
  if (width >= 1120) return 4;
  if (width >= 768) return 3;
  if (width >= 440) return 2;
  return 1;
}

export function useMasonryColumns(defaultColumns = 3) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [columnCount, setColumnCount] = useState(defaultColumns);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const update = (width: number) => {
      if (width <= 0) return;
      const next = columnsForWidth(width);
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
  }, []);

  return { containerRef, columnCount };
}
