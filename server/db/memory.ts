import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { createPrismaClient } from "./client";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS auth_users (
    username TEXT PRIMARY KEY NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS bookkeeping_announcements (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    published_at TEXT NOT NULL,
    published INTEGER NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS bookkeeping_announcements_public_pinned ON bookkeeping_announcements (published, pinned DESC, published_at DESC, id DESC)`,
  `CREATE INDEX IF NOT EXISTS bookkeeping_announcements_timeline_pinned ON bookkeeping_announcements (pinned DESC, published_at DESC, id DESC)`,
  `CREATE TABLE IF NOT EXISTS novel_fingerprint_quota (
    fingerprint TEXT NOT NULL,
    day TEXT NOT NULL,
    chars INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (fingerprint, day)
  )`,
  `CREATE TABLE IF NOT EXISTS gallery_assets (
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
  )`,
  `CREATE INDEX IF NOT EXISTS gallery_assets_album_created ON gallery_assets (album, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS gallery_assets_created ON gallery_assets (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS gallery_media_views (
    media_key TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    album TEXT NOT NULL,
    kind TEXT NOT NULL,
    view_count INTEGER NOT NULL DEFAULT 0,
    last_viewed_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS gallery_media_views_popular ON gallery_media_views (view_count DESC, last_viewed_at DESC)`,
];

export async function createMemoryPrisma() {
  const dir = mkdtempSync(join(tmpdir(), "landing-db-"));
  const url = `file:${join(dir, "test.db")}`;
  const setup = createClient({ url });
  try {
    for (const sql of SCHEMA) await setup.execute(sql);
  } finally {
    setup.close();
  }
  const prisma = createPrismaClient(url);
  const client = createClient({ url });
  return {
    prisma,
    client,
    url,
    async close() {
      client.close();
      await prisma.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
