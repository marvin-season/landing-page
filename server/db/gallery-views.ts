import type { GalleryMediaKind } from "@/lib/gallery/types";
import { Prisma, type PrismaClient } from "../../generated/prisma/client";
import { getPrisma } from "./client";

export interface GalleryMediaViewRecord {
  mediaKey: string;
  title: string;
  album: string;
  kind: GalleryMediaKind;
  viewCount: number;
  lastViewedAt: string;
  updatedAt: string;
}

export interface RecordGalleryViewInput {
  mediaKey: string;
  title: string;
  album: string;
  kind: GalleryMediaKind;
}

const schemaReady = new WeakMap<PrismaClient, Promise<void>>();

async function ensureGalleryViewsSchema(prisma: PrismaClient): Promise<void> {
  let pending = schemaReady.get(prisma);
  if (!pending) {
    pending = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS gallery_media_views (
          media_key TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          album TEXT NOT NULL,
          kind TEXT NOT NULL,
          view_count INTEGER NOT NULL DEFAULT 0,
          last_viewed_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
      `);
      await prisma.$executeRawUnsafe(
        "CREATE INDEX IF NOT EXISTS gallery_media_views_popular ON gallery_media_views (view_count DESC, last_viewed_at DESC)",
      );
    })().catch((error) => {
      schemaReady.delete(prisma);
      throw error;
    });
    schemaReady.set(prisma, pending);
  }
  await pending;
}

function toRecord(row: {
  mediaKey: string;
  title: string;
  album: string;
  kind: string;
  viewCount: number;
  lastViewedAt: string;
  updatedAt: string;
}): GalleryMediaViewRecord {
  return {
    mediaKey: row.mediaKey,
    title: row.title,
    album: row.album,
    kind: row.kind === "video" ? "video" : "image",
    viewCount: Number(row.viewCount) || 0,
    lastViewedAt: row.lastViewedAt,
    updatedAt: row.updatedAt,
  };
}

export function createGalleryViewStore(
  resolvePrisma: () => PrismaClient = getPrisma,
) {
  async function db() {
    const prisma = resolvePrisma();
    await ensureGalleryViewsSchema(prisma);
    return prisma;
  }

  return {
    async recordView(
      input: RecordGalleryViewInput,
    ): Promise<GalleryMediaViewRecord> {
      const prisma = await db();
      const now = new Date().toISOString();

      await prisma.$executeRaw(Prisma.sql`
        INSERT INTO gallery_media_views (
          media_key,
          title,
          album,
          kind,
          view_count,
          last_viewed_at,
          updated_at
        )
        VALUES (
          ${input.mediaKey},
          ${input.title},
          ${input.album},
          ${input.kind},
          1,
          ${now},
          ${now}
        )
        ON CONFLICT(media_key) DO UPDATE SET
          title = excluded.title,
          album = excluded.album,
          kind = excluded.kind,
          view_count = gallery_media_views.view_count + 1,
          last_viewed_at = excluded.last_viewed_at,
          updated_at = excluded.updated_at
      `);

      const row = await prisma.galleryMediaView.findUnique({
        where: { mediaKey: input.mediaKey },
      });

      if (!row) {
        return {
          mediaKey: input.mediaKey,
          title: input.title,
          album: input.album,
          kind: input.kind,
          viewCount: 1,
          lastViewedAt: now,
          updatedAt: now,
        };
      }

      return toRecord(row);
    },

    async list(): Promise<GalleryMediaViewRecord[]> {
      const prisma = await db();
      const rows = await prisma.galleryMediaView.findMany({
        orderBy: [
          { viewCount: "desc" },
          { lastViewedAt: "desc" },
          { mediaKey: "asc" },
        ],
      });
      return rows.map(toRecord);
    },

    async getCountMap(): Promise<Map<string, GalleryMediaViewRecord>> {
      const records = await this.list();
      return new Map(records.map((record) => [record.mediaKey, record]));
    },
  };
}

export const galleryViewStore = createGalleryViewStore();
