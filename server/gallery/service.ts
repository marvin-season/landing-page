import { formatAlbumLabel } from "@/lib/gallery/media-utils";
import type { GalleryMediaItem } from "@/lib/gallery/types";
import {
  type GalleryAssetRecord,
  galleryAssetStore,
} from "../db/gallery-assets";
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
    const records = await galleryAssetStore.list();
    if (records.length === 0) return [];
    return await Promise.all(
      records.map((record) => signGalleryAssetRecord(record)),
    );
  } catch (error) {
    console.warn("[gallery] Failed to load R2 gallery assets:", error);
    return [];
  }
}
