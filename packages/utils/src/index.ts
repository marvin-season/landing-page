import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// biome-ignore lint/performance/noBarrelFile: package public API entrypoint.
export { isDevelopment, isProduction } from "./env";

const DS_FONT_SIZE_RE =
  /^ds-(?:button|input|select|card|tag)(?:-(?:sm|md|lg))?$/;
const DS_TOKEN_PREFIX_RE = /^ds-/;

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: [(value: string) => DS_FONT_SIZE_RE.test(value)] }],
    },
    theme: {
      spacing: [(value: string) => DS_TOKEN_PREFIX_RE.test(value)],
      radius: [(value: string) => DS_TOKEN_PREFIX_RE.test(value)],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export { sleep as delay };
