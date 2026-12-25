import {
  formatAlbumLabel,
  getGalleryMediaViewKey,
} from "@/lib/gallery/media-utils";
import type { GalleryMediaItem } from "@/lib/gallery/types";
import {
  type GalleryAssetRecord,
  galleryAssetStore,
} from "../db/gallery-assets";
import { galleryViewStore } from "../db/gallery-views";
import { createR2ReadUrl, isR2Configured } from "./r2";

export async function signGalleryAssetRecord(
  record: GalleryAssetRecord,
  signReadUrl: (objectKey: string) => Promise<string> = createR2ReadUrl,
): Promise<GalleryMediaItem> {
  const [src, posterSrc] = await Promise.all([
    signReadUrl(record.objectKey),
    record.posterKey
      ? signReadUrl(record.posterKey)
      : Promise.resolve(undefined),
  ]);

  return {
    id: record.id,
    title: record.title,
    album: record.album,
    albumLabel: formatAlbumLabel(record.album),
    kind: record.kind,
    source: "r2",
    src,
    posterSrc,
    objectKey: record.objectKey,
    mimeType: record.mimeType,
    width: record.width ?? undefined,
    height: record.height ?? undefined,
    duration: record.duration ?? undefined,
    sizeBytes: record.sizeBytes ?? undefined,
    createdAt: record.createdAt,
  };
}

export async function loadSignedR2GalleryItems(): Promise<GalleryMediaItem[]> {
  if (!isR2Configured()) return [];

  try {
    const records = (await galleryAssetStore.list()).filter(
      (record) => record.kind === "image",
    );
    if (records.length === 0) return [];
    return await Promise.all(
      records.map((record) => signGalleryAssetRecord(record)),
    );
  } catch (error) {
    console.warn("[gallery] Failed to load R2 gallery assets:", error);
    return [];
  }
}

export async function loadGalleryViewCountMap() {
  try {
    return await galleryViewStore.getCountMap();
  } catch (error) {
    console.warn("[gallery] Failed to load gallery view counts:", error);
    return new Map<string, { viewCount: number; lastViewedAt: string }>();
  }
}

export function attachGalleryViewCounts(
  items: GalleryMediaItem[],
  viewMap: Map<string, { viewCount: number; lastViewedAt: string }>,
): GalleryMediaItem[] {
  if (viewMap.size === 0) return items;
  return items.map((item) => {
    const key = getGalleryMediaViewKey(item);
    if (!key) return item;
    const stats = viewMap.get(key);
    if (!stats) return item;
    return {
      ...item,
      viewCount: stats.viewCount,
      lastViewedAt: stats.lastViewedAt,
    };
  });
}
