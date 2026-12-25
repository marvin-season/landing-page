import type {
  GalleryAlbumSummary,
  GalleryMediaItem,
  GalleryMediaKind,
  GallerySortMode,
  GalleryTypeFilter,
} from "./types";

export const ALL_ALBUM_ID = "__all__";
export const DEFAULT_LOCAL_ALBUM = "本地导入";

/**
 * Stable key used to track view statistics in `gallery_media_views`.
 * Returns null for browser-only temporary IndexedDB items.
 */
export function getGalleryMediaViewKey(item: {
  id: string;
  source: GalleryMediaItem["source"];
  objectKey?: string;
}): string | null {
  if (item.source === "r2") return item.objectKey ?? item.id;
  if (item.source === "static") return item.id;
  return null;
}

const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".avif",
  ".svg",
]);

const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov", ".m4v", ".ogv"]);

export function getExtensionFromPath(input: string): string {
  const clean = input.split(/[?#]/, 1)[0] ?? "";
  const lastDot = clean.lastIndexOf(".");
  if (lastDot <= 0) return "";
  const lastSlash = clean.lastIndexOf("/");
  if (lastDot < lastSlash) return "";
  return clean.slice(lastDot).toLowerCase();
}

export function detectMediaKindFromPath(
  input: string,
): GalleryMediaKind | null {
  const ext = getExtensionFromPath(input);
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  return null;
}

export function detectMediaKindFromMime(
  mimeType?: string | null,
): GalleryMediaKind | null {
  if (!mimeType) return null;
  const normalized = mimeType.toLowerCase();
  if (normalized.startsWith("image/")) return "image";
  if (normalized.startsWith("video/")) return "video";
  return null;
}

export function isValidExternalMediaUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function deriveTitleFromUrlOrFilename(input: string): string {
  const clean = input.split(/[?#]/, 1)[0] ?? "";
  const segment = clean.split("/").filter(Boolean).pop() ?? clean;
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Keep raw segment if URL decoding fails.
  }
  const lastDot = decoded.lastIndexOf(".");
  const base = lastDot > 0 ? decoded.slice(0, lastDot) : decoded;
  return base.trim() || "未命名媒体";
}

export function formatAlbumLabel(albumId: string): string {
  const trimmed = albumId.trim();
  if (!trimmed) return "默认相册";
  return trimmed
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" / ");
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

export function buildAlbumSummaries(
  items: GalleryMediaItem[],
): GalleryAlbumSummary[] {
  const map = new Map<string, GalleryAlbumSummary>();

  for (const item of items) {
    const coverCandidate = item.kind === "image" ? item.src : item.posterSrc;
    const existing = map.get(item.album);
    if (existing) {
      existing.count += 1;
      if (item.kind === "image") {
        existing.imageCount += 1;
      } else {
        existing.videoCount += 1;
      }
      if (coverCandidate) {
        if (!existing.coverSrc || existing.coverKind === "video") {
          existing.coverSrc = coverCandidate;
          existing.coverKind = "image";
        }
        if (existing.previewSrcs.length < 4) {
          existing.previewSrcs.push(coverCandidate);
        }
      }
    } else {
      map.set(item.album, {
        id: item.album,
        label: item.albumLabel || formatAlbumLabel(item.album),
        count: 1,
        imageCount: item.kind === "image" ? 1 : 0,
        videoCount: item.kind === "video" ? 1 : 0,
        coverSrc: coverCandidate ?? item.src,
        coverKind: coverCandidate ? "image" : item.kind,
        previewSrcs: coverCandidate ? [coverCandidate] : [],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => naturalCompare(a.id, b.id));
}

export function filterGalleryItems(
  items: GalleryMediaItem[],
  options: {
    album: string;
    typeFilter: GalleryTypeFilter;
    query?: string;
  },
): GalleryMediaItem[] {
  const normalizedQuery = options.query?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    if (options.album !== ALL_ALBUM_ID && item.album !== options.album) {
      return false;
    }
    if (options.typeFilter !== "all" && item.kind !== options.typeFilter) {
      return false;
    }
    if (normalizedQuery) {
      const haystack =
        `${item.title} ${item.albumLabel} ${item.album}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function getGalleryItemResolution(item: GalleryMediaItem): number {
  if (
    typeof item.width === "number" &&
    typeof item.height === "number" &&
    item.width > 0 &&
    item.height > 0
  ) {
    return item.width * item.height;
  }
  return -1;
}

export function sortGalleryItems(
  items: GalleryMediaItem[],
  sortMode: GallerySortMode,
): GalleryMediaItem[] {
  if (sortMode === "default") return items;

  if (sortMode === "popular") {
    return [...items].sort((a, b) => {
      const diff = (b.viewCount ?? 0) - (a.viewCount ?? 0);
      if (diff !== 0) return diff;
      return (b.lastViewedAt ?? "").localeCompare(a.lastViewedAt ?? "");
    });
  }

  return [...items].sort((a, b) => {
    const areaDiff = getGalleryItemResolution(b) - getGalleryItemResolution(a);
    if (areaDiff !== 0) return areaDiff;
    const edgeDiff =
      Math.max(b.width ?? 0, b.height ?? 0) -
      Math.max(a.width ?? 0, a.height ?? 0);
    if (edgeDiff !== 0) return edgeDiff;
    return (b.sizeBytes ?? -1) - (a.sizeBytes ?? -1);
  });
}

export interface MasonryEntry {
  item: GalleryMediaItem;
  index: number;
}

/**
 * Distributes items left-to-right into the shortest column using each item's
 * aspect ratio (height / width) so waterfall columns stay visually balanced.
 */
export function distributeMasonryColumns(
  items: GalleryMediaItem[],
  columnCount: number,
): MasonryEntry[][] {
  const safeCols = Math.max(1, Math.floor(columnCount));
  const columns: MasonryEntry[][] = Array.from({ length: safeCols }, () => []);
  const heights: number[] = Array.from({ length: safeCols }, () => 0);

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    let shortestIdx = 0;
    for (let col = 1; col < safeCols; col += 1) {
      if (heights[col] < heights[shortestIdx]) {
        shortestIdx = col;
      }
    }

    const ratio =
      item.width && item.height && item.width > 0
        ? Math.min(Math.max(item.height / item.width, 0.45), 2.4)
        : item.kind === "video"
          ? 0.75
          : 1.25;

    columns[shortestIdx].push({ item, index });
    // Include a small constant gap weight per card.
    heights[shortestIdx] += ratio + 0.12;
  }

  return columns;
}

export function formatDuration(seconds?: number): string | null {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return null;
  }
  const rounded = Math.round(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatFileSize(bytes?: number): string | null {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes <= 0) {
    return null;
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Parses image dimensions from the initial bytes of PNG, GIF, JPEG, or WebP files.
 * Returns undefined for unsupported or truncated headers.
 */
export function parseImageDimensions(
  buffer: Uint8Array,
): { width: number; height: number } | undefined {
  const view = new DataView(
    buffer.buffer,
    buffer.byteOffset,
    buffer.byteLength,
  );
  const len = buffer.byteLength;

  // PNG: 8-byte signature + IHDR chunk (width at 16, height at 20)
  if (
    len >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) return { width, height };
  }

  // GIF: GIF87a / GIF89a (width at 6, height at 8, little-endian)
  if (
    len >= 10 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46
  ) {
    const width = view.getUint16(6, true);
    const height = view.getUint16(8, true);
    if (width > 0 && height > 0) return { width, height };
  }

  // WebP: RIFF....WEBP followed by VP8 / VP8L / VP8X chunk
  if (
    len >= 30 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    const chunk = String.fromCharCode(
      buffer[12],
      buffer[13],
      buffer[14],
      buffer[15],
    );
    if (chunk === "VP8X" && len >= 30) {
      const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    } else if (chunk === "VP8L" && len >= 25 && buffer[20] === 0x2f) {
      const bits = view.getUint32(21, true);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height };
    } else if (
      chunk === "VP8 " &&
      len >= 30 &&
      buffer[23] === 0x9d &&
      buffer[24] === 0x01 &&
      buffer[25] === 0x2a
    ) {
      const width = view.getUint16(26, true) & 0x3fff;
      const height = view.getUint16(28, true) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    }
  }

  // JPEG: SOI (0xFFD8) followed by SOF0/SOF1/SOF2 markers
  if (len >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < len) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (offset < len && buffer[offset] === 0xff) offset += 1;
      if (offset >= len) break;
      const marker = buffer[offset];
      offset += 1;
      // Standalone markers without length
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01) continue;
      if (marker >= 0xd0 && marker <= 0xd7) continue;
      if (offset + 2 > len) break;
      const segmentLength = view.getUint16(offset, false);
      if (segmentLength < 2) break;
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (offset + 7 <= len) {
          const height = view.getUint16(offset + 3, false);
          const width = view.getUint16(offset + 5, false);
          if (width > 0 && height > 0) return { width, height };
        }
        break;
      }
      offset += segmentLength;
    }
  }

  return undefined;
}
