"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { type ChapterTextRange, replaceTextRange } from "./chapter-text";

export function useTextReveal({
  baseText,
  draftText,
  preview,
  showingPreview,
  isRewrite,
  rewriteRange,
  generationStopped,
}: {
  baseText: string;
  draftText: string;
  preview: string;
  showingPreview: boolean;
  isRewrite: boolean;
  rewriteRange?: ChapterTextRange;
  generationStopped: boolean;
}) {
  const [revealedLength, setRevealedLength] = useState(0);
  const revealGeneratedText = showingPreview && !generationStopped;
  const textToReveal = showingPreview ? preview : draftText;
  const newTextLength = textToReveal.length - revealedLength;
  const frameLength =
    isRewrite && revealGeneratedText
      ? Math.min(textToReveal.length, Math.max(1, revealedLength))
      : revealGeneratedText
        ? Math.min(
            textToReveal.length,
            revealedLength + Math.max(24, Math.ceil(newTextLength / 8)),
          )
        : textToReveal.length;
  const visibleLength =
    frameLength < textToReveal.length &&
    (textToReveal.codePointAt(frameLength - 1) ?? 0) > 0xffff
      ? frameLength + 1
      : frameLength;
  const revealPending = visibleLength < textToReveal.length;
  const visibleText = revealPending
    ? replaceTextRange(
        baseText,
        textToReveal.slice(0, visibleLength),
        rewriteRange,
      )
    : draftText;

  useLayoutEffect(() => {
    if (isRewrite || revealedLength === visibleLength || !revealGeneratedText)
      return;
    const frame = requestAnimationFrame(() => setRevealedLength(visibleLength));
    return () => cancelAnimationFrame(frame);
  }, [isRewrite, revealGeneratedText, revealedLength, visibleLength]);

  const rewriteHasMore = isRewrite && revealPending;
  const advanceRewrite = useEffectEvent((from: number) => {
    if (!rewriteHasMore || visibleLength !== from) return;
    const remaining = textToReveal.length - from;
    const step = Math.max(2, Math.ceil(remaining / 12));
    setRevealedLength(Math.min(textToReveal.length, from + step));
  });

  // Incoming deltas extend the buffer without restarting the display timer.
  useEffect(() => {
    if (!rewriteHasMore) return;
    const timer = setTimeout(() => advanceRewrite(visibleLength), 40);
    return () => clearTimeout(timer);
  }, [rewriteHasMore, visibleLength]);

  return {
    visibleLength,
    visibleText,
    revealPending,
    resetReveal: (initialLength = 0) => setRevealedLength(initialLength),
  };
}
