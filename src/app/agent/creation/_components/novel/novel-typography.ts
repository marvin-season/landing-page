"use client";

import { useCallback, useEffect, useState } from "react";

export type NovelFontSize = "sm" | "md" | "lg";
export type NovelLineHeight = "normal" | "relaxed";
export type NovelFontFamily = "book" | "sans";

export type NovelTypography = {
  size: NovelFontSize;
  leading: NovelLineHeight;
  font: NovelFontFamily;
};

export const defaultNovelTypography: NovelTypography = {
  size: "md",
  leading: "relaxed",
  font: "book",
};

const storageKey = "novel-typography:v1";
const changeEvent = "novel-typography-change";

export function parseNovelTypography(raw: string | null): NovelTypography {
  if (!raw) return defaultNovelTypography;
  try {
    const parsed = JSON.parse(raw) as Partial<NovelTypography>;
    const size: NovelFontSize =
      parsed.size === "sm" || parsed.size === "md" || parsed.size === "lg"
        ? parsed.size
        : defaultNovelTypography.size;
    const leading: NovelLineHeight =
      parsed.leading === "normal" || parsed.leading === "relaxed"
        ? parsed.leading
        : defaultNovelTypography.leading;
    const font: NovelFontFamily =
      parsed.font === "book" || parsed.font === "sans"
        ? parsed.font
        : defaultNovelTypography.font;
    return { size, leading, font };
  } catch {
    return defaultNovelTypography;
  }
}

export function readNovelTypography(
  storage: Pick<Storage, "getItem"> = window.localStorage,
): NovelTypography {
  try {
    return parseNovelTypography(storage.getItem(storageKey));
  } catch {
    return defaultNovelTypography;
  }
}

export function writeNovelTypography(
  next: NovelTypography,
  storage: Pick<Storage, "setItem"> = window.localStorage,
) {
  try {
    storage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function useNovelTypography() {
  const [typography, setTypography] = useState<NovelTypography>(
    defaultNovelTypography,
  );

  useEffect(() => {
    setTypography(readNovelTypography());
    function onChange() {
      setTypography(readNovelTypography());
    }
    window.addEventListener(changeEvent, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(changeEvent, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const updateTypography = useCallback((patch: Partial<NovelTypography>) => {
    setTypography((current) => {
      const next = { ...current, ...patch };
      writeNovelTypography(next);
      window.dispatchEvent(new Event(changeEvent));
      return next;
    });
  }, []);

  return { typography, updateTypography };
}

export function readingProseClasses({ size, leading, font }: NovelTypography) {
  const fontClass = font === "book" ? "font-book" : "font-sans";
  const sizeClass =
    size === "sm"
      ? "text-[0.9375rem] sm:text-base"
      : size === "lg"
        ? "text-lg sm:text-[1.25rem]"
        : "text-[1.0625rem] sm:text-lg";
  const leadingClass =
    leading === "normal"
      ? "leading-[1.75] sm:leading-[1.75]"
      : "leading-[2.0] sm:leading-[2.0]";
  return `${fontClass} ${sizeClass} ${leadingClass}`;
}

export function editorProseClasses({ size, leading, font }: NovelTypography) {
  const fontClass = font === "book" ? "font-book" : "font-sans";
  const sizeClass =
    size === "sm"
      ? "text-[0.9375rem]"
      : size === "lg"
        ? "text-[1.1875rem]"
        : "text-[1.0625rem]";
  const leadingClass = leading === "normal" ? "leading-7" : "leading-8";
  return `${fontClass} ${sizeClass} ${leadingClass}`;
}

export function estimateReadingMinutes(charCount: number) {
  if (charCount <= 0) return 0;
  return Math.max(1, Math.round(charCount / 450));
}
