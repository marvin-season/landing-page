import type { GalleryMediaKind } from "@/lib/gallery/types";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import { getPrisma } from "./client";

export class GalleryAssetNotFound extends Error {
  constructor(id: string) {
    super(`Gallery asset not found: ${id}`);
    this.name = "GalleryAssetNotFound";
  }
}

export interface GalleryAssetRecord {
  id: string;
  objectKey: string;
  posterKey: string | null;
  album: string;
  title: string;
  kind: GalleryMediaKind;
  mimeType: string;
  width: number | null;
  height: number | null;
  duration: number | null;
  sizeBytes: number | null;
  createdAt: string;
  createdBy: string;
}

export interface CreateGalleryAssetInput {
  id?: string;
  objectKey: string;
  posterKey?: string | null;
  album: string;
  title: string;
  kind: GalleryMediaKind;
  mimeType: string;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
  sizeBytes?: number | null;
  createdAt?: string;
  createdBy: string;
}

function toRecord(row: {
  id: string;
  objectKey: string;
  posterKey: string | null;
  album: string;
  title: string;
  kind: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  duration: number | null;
  sizeBytes: number | null;
  createdAt: string;
  createdBy: string;
}): GalleryAssetRecord {
  return {
    id: row.id,
    objectKey: row.objectKey,
    posterKey: row.posterKey,
    album: row.album,
    title: row.title,
    kind: row.kind === "video" ? "video" : "image",
    mimeType: row.mimeType,
    width: row.width,
    height: row.height,
    duration: row.duration,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt,
    createdBy: row.createdBy,
  };
}

function isPrismaNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2025"
  );
}

const schemaReady = new WeakMap<PrismaClient, Promise<void>>();

async function ensureGalleryAssetsSchema(prisma: PrismaClient): Promise<void> {
  let pending = schemaReady.get(prisma);
  if (!pending) {
    pending = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS gallery_assets (
          id TEXT PRIMARY KEY NOT NULL,
          object_key TEXT NOT NULL UNIQUE,
          poster_key TEXT,
          album TEXT NOT NULL,
          title TEXT NOT NULL,
          kind TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          width INTEGER,
          height INTEGER,
          duration REAL,
          size_bytes INTEGER,
          created_at TEXT NOT NULL,
          created_by TEXT NOT NULL
        )
      `);
      const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        "PRAGMA table_info(gallery_assets)",
      );
      if (!columns.some((col) => col.name === "poster_key")) {
        await prisma.$executeRawUnsafe(
          "ALTER TABLE gallery_assets ADD COLUMN poster_key TEXT",
        );
      }
      await prisma.$executeRawUnsafe(
        "CREATE INDEX IF NOT EXISTS gallery_assets_album_created ON gallery_assets (album, created_at DESC)",
      );
      await prisma.$executeRawUnsafe(
        "CREATE INDEX IF NOT EXISTS gallery_assets_created ON gallery_assets (created_at DESC)",
      );
    })().catch((error) => {
      schemaReady.delete(prisma);
      throw error;
    });
    schemaReady.set(prisma, pending);
  }
  await pending;
}

export function createGalleryAssetStore(
  resolvePrisma: () => PrismaClient = getPrisma,
) {
  async function db() {
    const prisma = resolvePrisma();
    await ensureGalleryAssetsSchema(prisma);
    return prisma;
  }

  return {
    async list(): Promise<GalleryAssetRecord[]> {
      const prisma = await db();
      const rows = await prisma.galleryAsset.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      return rows.map(toRecord);
    },

    async findById(id: string): Promise<GalleryAssetRecord | null> {
      const prisma = await db();
      const row = await prisma.galleryAsset.findUnique({ where: { id } });
      return row ? toRecord(row) : null;
    },

    async create(input: CreateGalleryAssetInput): Promise<GalleryAssetRecord> {
      const prisma = await db();
      const row = await prisma.galleryAsset.create({
        data: {
          id: input.id ?? crypto.randomUUID(),
          objectKey: input.objectKey,
          posterKey: input.posterKey ?? null,
          album: input.album,
          title: input.title,
          kind: input.kind,
          mimeType: input.mimeType,
          width: input.width ?? null,
          height: input.height ?? null,
          duration: input.duration ?? null,
          sizeBytes: input.sizeBytes ?? null,
          createdAt: input.createdAt ?? new Date().toISOString(),
          createdBy: input.createdBy,
        },
      });
      return toRecord(row);
    },

    async upsertByObjectKey(
      input: CreateGalleryAssetInput,
    ): Promise<GalleryAssetRecord> {
      const prisma = await db();
      const row = await prisma.galleryAsset.upsert({
        where: { objectKey: input.objectKey },
        create: {
          id: input.id ?? crypto.randomUUID(),
          objectKey: input.objectKey,
          posterKey: input.posterKey ?? null,
          album: input.album,
          title: input.title,
          kind: input.kind,
          mimeType: input.mimeType,
          width: input.width ?? null,
          height: input.height ?? null,
          duration: input.duration ?? null,
          sizeBytes: input.sizeBytes ?? null,
          createdAt: input.createdAt ?? new Date().toISOString(),
          createdBy: input.createdBy,
        },
        update: {
          posterKey: input.posterKey ?? null,
          album: input.album,
          title: input.title,
          kind: input.kind,
          mimeType: input.mimeType,
          width: input.width ?? null,
          height: input.height ?? null,
          duration: input.duration ?? null,
          sizeBytes: input.sizeBytes ?? null,
        },
      });
      return toRecord(row);
    },

    async remove(id: string): Promise<GalleryAssetRecord> {
      const prisma = await db();
      try {
        const row = await prisma.galleryAsset.delete({ where: { id } });
        return toRecord(row);
      } catch (error) {
        if (isPrismaNotFound(error)) {
          throw new GalleryAssetNotFound(id);
        }
        throw error;
      }
    },
  };
}

export const galleryAssetStore = createGalleryAssetStore();
