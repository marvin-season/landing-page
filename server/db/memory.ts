import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../../generated/prisma/client";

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
    published INTEGER NOT NULL DEFAULT 0,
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
  const prisma = new PrismaClient({ adapter: new PrismaLibSql({ url }) });
  const client = createClient({ url });
  return {
    prisma,
    client,
    async close() {
      client.close();
      await prisma.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
