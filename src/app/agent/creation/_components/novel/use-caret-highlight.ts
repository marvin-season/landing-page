"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";

export function useCaretHighlight({
  editorRef,
  enabled,
  textVersion,
}: {
  editorRef: RefObject<HTMLTextAreaElement | null>;
  enabled: boolean;
  textVersion: string;
}) {
  const caretMirrorRef = useRef<HTMLDivElement>(null);
  const caretBarRef = useRef<HTMLDivElement>(null);
  const caretLineTop = useRef(0);
  const metricsRef = useRef<{ lineHeight: number; paddingTop: number } | null>(
    null,
  );
  const rafRef = useRef<number | null>(null);

  const measureMetrics = useCallback(() => {
    const input = editorRef.current;
    if (!input) return null;
    const style = getComputedStyle(input);
    const metrics = {
      lineHeight: Number.parseFloat(style.lineHeight),
      paddingTop: Number.parseFloat(style.paddingTop),
    };
    metricsRef.current = metrics;
    return metrics;
  }, [editorRef]);

  const placeCaretBar = useCallback((scrollTop: number) => {
    const bar = caretBarRef.current;
    if (bar?.style.visibility === "visible")
      bar.style.transform = `translateY(${caretLineTop.current - scrollTop}px)`;
  }, []);

  const syncCaretNow = useCallback(() => {
    const input = editorRef.current;
    const layer = caretMirrorRef.current;
    const bar = caretBarRef.current;
    if (!input || !layer || !bar) return;
    if (document.activeElement !== input) {
      bar.style.visibility = "hidden";
      return;
    }

    const caret =
      input.selectionDirection === "backward"
        ? input.selectionStart
        : input.selectionEnd;
    const value = input.value;
    // Keep the full line wrapping and give a trailing empty line a text box.
    const text = !value || value.endsWith("\n") ? `${value}\u200b` : value;
    if (layer.textContent !== text) layer.textContent = text;
    const node = layer.firstChild;
    if (!node) return;
    layer.style.width = `${input.clientWidth}px`;

    const range = document.createRange();
    range.setStart(node, caret);
    range.setEnd(node, value[caret - 1] === "\n" ? caret + 1 : caret);
    const caretRect = range.getClientRects()[0];
    if (!caretRect) {
      bar.style.visibility = "hidden";
      return;
    }
    const metrics = metricsRef.current ?? measureMetrics();
    if (!metrics || !metrics.lineHeight) {
      bar.style.visibility = "hidden";
      return;
    }
    const { lineHeight, paddingTop } = metrics;
    const textTop = layer.getBoundingClientRect().top + paddingTop;
    const caretCenter = caretRect.top + caretRect.height / 2;
    const line = Math.floor((caretCenter - textTop) / lineHeight);
    caretLineTop.current = paddingTop + line * lineHeight;
    bar.style.height = `${lineHeight}px`;
    bar.style.visibility = "visible";
    placeCaretBar(input.scrollTop);
  }, [editorRef, measureMetrics, placeCaretBar]);

  const scheduleSyncCaret = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      syncCaretNow();
    });
  }, [syncCaretNow]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: textVersion tracks committed textarea content
  useLayoutEffect(() => {
    if (!enabled) return;
    if (document.activeElement !== editorRef.current) {
      if (caretBarRef.current) caretBarRef.current.style.visibility = "hidden";
      return;
    }
    syncCaretNow();
  }, [editorRef, enabled, syncCaretNow, textVersion]);

  useEffect(() => {
    const input = editorRef.current;
    if (!enabled || !input) return;
    measureMetrics();
    const onSelectionChange = () => {
      if (document.activeElement !== input) return;
      scheduleSyncCaret();
    };
    const onResize = () => {
      measureMetrics();
      if (document.activeElement === input) scheduleSyncCaret();
    };
    const observer = new ResizeObserver(onResize);
    input.addEventListener("focus", syncCaretNow);
    input.addEventListener("blur", syncCaretNow);
    input.addEventListener("keyup", scheduleSyncCaret);
    input.addEventListener("mouseup", scheduleSyncCaret);
    document.addEventListener("selectionchange", onSelectionChange);
    observer.observe(input);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      input.removeEventListener("focus", syncCaretNow);
      input.removeEventListener("blur", syncCaretNow);
      input.removeEventListener("keyup", scheduleSyncCaret);
      input.removeEventListener("mouseup", scheduleSyncCaret);
      document.removeEventListener("selectionchange", onSelectionChange);
      observer.disconnect();
    };
  }, [editorRef, enabled, measureMetrics, scheduleSyncCaret, syncCaretNow]);

  return { caretMirrorRef, caretBarRef, placeCaretBar };
}
