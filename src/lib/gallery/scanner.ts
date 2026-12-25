import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readSync,
  statSync,
} from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import {
  deriveTitleFromUrlOrFilename,
  detectMediaKindFromPath,
  formatAlbumLabel,
  naturalCompare,
  parseImageDimensions,
} from "./media-utils";
import type { GalleryMediaItem } from "./types";

export interface StaticGalleryRoot {
  /** Absolute filesystem directory to scan. */
  dirPath: string;
  /** Public URL prefix corresponding to dirPath (e.g. "/gallery" or "/images"). */
  urlPrefix: string;
  /** Default album id for files placed directly under dirPath. */
  rootAlbumId: string;
  /** Optional prefix when distinguishing nested folders across multiple roots. */
  albumPrefix?: string;
}

const HEADER_READ_BYTES = 65_536;
const POSTER_DIR_NAME = "posters";

function readStaticImageDimensions(
  filePath: string,
): { width: number; height: number } | undefined {
  let fd: number | undefined;
  try {
    fd = openSync(filePath, "r");
    const buffer = Buffer.allocUnsafe(HEADER_READ_BYTES);
    const bytesRead = readSync(fd, buffer, 0, HEADER_READ_BYTES, 0);
    if (bytesRead <= 0) return undefined;
    return parseImageDimensions(buffer.subarray(0, bytesRead));
  } catch {
    return undefined;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        // Ignore close errors.
      }
    }
  }
}

function encodeUrlPath(urlPrefix: string, relativePosixPath: string): string {
  const prefix = urlPrefix.replace(/\/+$/, "");
  const encodedSegments = relativePosixPath
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment));
  return `${prefix}/${encodedSegments.join("/")}`;
}

function walkMediaFiles(rootDir: string, currentDir: string, out: string[]) {
  let entries: string[];
  try {
    entries = readdirSync(currentDir);
  } catch {
    return;
  }

  entries.sort(naturalCompare);

  for (const name of entries) {
    if (name.startsWith(".")) continue;
    const fullPath = join(currentDir, name);
    let stat: ReturnType<typeof statSync>;
    try {
      stat = statSync(fullPath);
    } catch {
      continue;
    }

    if (stat.isDirectory()) {
      if (name.toLowerCase() === POSTER_DIR_NAME) continue;
      walkMediaFiles(rootDir, fullPath, out);
    } else if (stat.isFile()) {
      out.push(fullPath);
    }
  }
}

export function scanGalleryDirectories(
  roots: StaticGalleryRoot[],
): GalleryMediaItem[] {
  const items: GalleryMediaItem[] = [];
  const seenSrc = new Set<string>();

  for (const root of roots) {
    if (!existsSync(root.dirPath)) continue;

    const files: string[] = [];
    walkMediaFiles(root.dirPath, root.dirPath, files);

    for (const fullPath of files) {
      const kind = detectMediaKindFromPath(fullPath);
      if (kind !== "image") continue;

      const relNative = relative(root.dirPath, fullPath);
      const relPosix = relNative.split(sep).join(posix.sep);
      const src = encodeUrlPath(root.urlPrefix, relPosix);
      if (seenSrc.has(src)) continue;
      seenSrc.add(src);

      const dirPart = posix.dirname(relPosix);
      const rawAlbum =
        dirPart === "."
          ? root.rootAlbumId
          : root.albumPrefix
            ? `${root.albumPrefix}/${dirPart}`
            : dirPart;

      const dimensions = readStaticImageDimensions(fullPath);

      let sizeBytes: number | undefined;
      try {
        sizeBytes = statSync(fullPath).size;
      } catch {
        sizeBytes = undefined;
      }

      items.push({
        id: `static:${src}`,
        title: deriveTitleFromUrlOrFilename(relPosix),
        album: rawAlbum,
        albumLabel: formatAlbumLabel(rawAlbum),
        kind,
        source: "static",
        src,
        width: dimensions?.width,
        height: dimensions?.height,
        sizeBytes,
      });
    }
  }

  return items.sort((a, b) => {
    const albumCmp = naturalCompare(a.album, b.album);
    if (albumCmp !== 0) return albumCmp;
    return naturalCompare(a.title, b.title);
  });
}

export function getDefaultStaticGalleryRoots(
  cwd = process.cwd(),
): StaticGalleryRoot[] {
  return [
    {
      dirPath: resolve(cwd, "public/gallery"),
      urlPrefix: "/gallery",
      rootAlbumId: "默认相册",
    },
    {
      dirPath: resolve(cwd, "public/images"),
      urlPrefix: "/images",
      rootAlbumId: "默认图片",
    },
  ];
}

export function scanDefaultStaticGallery(
  cwd = process.cwd(),
): GalleryMediaItem[] {
  return scanGalleryDirectories(getDefaultStaticGalleryRoots(cwd));
}
