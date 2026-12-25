import Dexie from "dexie";
import {
  DEFAULT_LOCAL_ALBUM,
  deriveTitleFromUrlOrFilename,
  detectMediaKindFromPath,
  formatAlbumLabel,
  isValidExternalMediaUrl,
} from "./media-utils";
import type { GalleryMediaKind } from "./types";

export interface StoredLocalMediaRecord {
  id: string;
  title: string;
  album: string;
  kind: GalleryMediaKind;
  source: "local-file" | "external-url";
  url?: string;
  blob?: Blob;
  mimeType?: string;
  width?: number;
  height?: number;
  duration?: number;
  sizeBytes?: number;
  createdAt: string;
}

export interface AddLocalFileInput {
  file: Blob;
  filename: string;
  kind: GalleryMediaKind;
  album?: string;
  title?: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface AddExternalUrlInput {
  url: string;
  kind?: GalleryMediaKind;
  album?: string;
  title?: string;
}

const db = new Dexie("gallery-media");

db.version(1).stores({
  media: "id, album, kind, createdAt",
});

const mediaTable = db.table<StoredLocalMediaRecord, string>("media");

function createLocalMediaId(): string {
  return `local:${crypto.randomUUID()}`;
}

function normalizeAlbumName(album?: string): string {
  const cleaned = album
    ?.trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
  return cleaned || DEFAULT_LOCAL_ALBUM;
}

export const galleryIdbStore = {
  async list(): Promise<StoredLocalMediaRecord[]> {
    const rows = await mediaTable.toArray();
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async addLocalFile(
    input: AddLocalFileInput,
  ): Promise<StoredLocalMediaRecord> {
    const album = normalizeAlbumName(input.album);
    const record: StoredLocalMediaRecord = {
      id: createLocalMediaId(),
      title:
        input.title?.trim() || deriveTitleFromUrlOrFilename(input.filename),
      album,
      kind: input.kind,
      source: "local-file",
      blob: input.file,
      mimeType: input.file.type || undefined,
      width: input.width,
      height: input.height,
      duration: input.duration,
      sizeBytes: input.file.size || undefined,
      createdAt: new Date().toISOString(),
    };
    await mediaTable.put(record);
    return record;
  },

  async addExternalUrl(
    input: AddExternalUrlInput,
  ): Promise<StoredLocalMediaRecord> {
    const trimmedUrl = input.url.trim();
    if (!isValidExternalMediaUrl(trimmedUrl)) {
      throw new Error("请输入有效的 http:// 或 https:// 媒体链接");
    }

    const inferredKind =
      input.kind ?? detectMediaKindFromPath(trimmedUrl) ?? "image";
    const album = normalizeAlbumName(input.album);
    const record: StoredLocalMediaRecord = {
      id: createLocalMediaId(),
      title: input.title?.trim() || deriveTitleFromUrlOrFilename(trimmedUrl),
      album,
      kind: inferredKind,
      source: "external-url",
      url: trimmedUrl,
      createdAt: new Date().toISOString(),
    };
    await mediaTable.put(record);
    return record;
  },

  async remove(id: string): Promise<void> {
    await mediaTable.delete(id);
  },

  async clear(): Promise<void> {
    await mediaTable.clear();
  },

  formatAlbumLabel,
};
