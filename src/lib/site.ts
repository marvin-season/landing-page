import type { Metadata } from "next";

export const SITE_NAME = "Crayon Shin-chan";

export function brandedTitle(defaultTitle: string): Metadata["title"] {
  return {
    default: defaultTitle,
    template: `%s · ${SITE_NAME}`,
  };
}

export const siteFavicons = {
  icon: [
    { url: "/favicon.ico", sizes: "any" },
    { url: "/favicon-pen.gif", sizes: "48x48", type: "image/gif" },
  ],
  shortcut: "/favicon.ico",
};
