import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { type Client, createClient, type Transaction } from "@libsql/client";
import {
  CreationError,
  type CreationPreset,
  type CreationRoom,
  configSchema,
  creationKindSchema,
  idSchema,
  presetInputSchema,
  type RoomListItem,
} from "./model";

export function roomListing(room: CreationRoom): RoomListItem {
  return {
    id: room.id,
    kind: room.kind,
    status: room.status,
    title: room.config.title,
    characters: room.config.characters.map((c) => c.name),
    updatedAt: room.updatedAt,
  };
}

export function createCreationStore(getClient: () => Client) {
  let ready: Promise<Client> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  function serial<T>(work: () => Promise<T>): Promise<T> {
    const pending = queue.then(work, work).catch((error: unknown) => {
      if (error instanceof CreationError) throw error;
      throw new CreationError(
        "storage_unavailable",
        "存档读取或保存失败，请检查数据库后重试",
        503,
      );
    });
    queue = pending.catch(() => {});
    return pending;
  }
  function database() {
    ready ??= (async () => {
      const db = getClient();
      await db.batch(
        [
          "CREATE TABLE IF NOT EXISTS world_rooms (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, data TEXT NOT NULL, listing TEXT NOT NULL, updated_at TEXT NOT NULL)",
          "CREATE INDEX IF NOT EXISTS world_rooms_owner ON world_rooms(owner_id, updated_at DESC)",
          "CREATE TABLE IF NOT EXISTS world_presets (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, data TEXT NOT NULL)",
        ],
        "write",
      );
      return db;
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
    return ready;
  }
  async function load(tx: Transaction, ownerId: string, id: string) {
    const result = await tx.execute({
      sql: "SELECT data FROM world_rooms WHERE id = ? AND owner_id = ?",
      args: [id, ownerId],
    });
    if (!result.rows[0])
      throw new CreationError("not_found", "作品不存在或无权访问", 404);
    const room = JSON.parse(String(result.rows[0].data)) as CreationRoom;
    if (!creationKindSchema.safeParse(room.kind).success)
      throw new CreationError("not_found", "作品不存在或无权访问", 404);
    return room;
  }
  async function persist(tx: Transaction, room: CreationRoom) {
    await tx.execute({
      sql: "UPDATE world_rooms SET data = ?, listing = ?, updated_at = ? WHERE id = ? AND owner_id = ?",
      args: [
        JSON.stringify(room),
        JSON.stringify(roomListing(room)),
        room.updatedAt,
        room.id,
        room.ownerId,
      ],
    });
  }
  async function change<T>(
    ownerId: string,
    id: string,
    work: (room: CreationRoom, tx: Transaction) => T | Promise<T>,
  ) {
    return serial(async () => {
      const tx = await (await database()).transaction("write");
      try {
        const room = await load(tx, ownerId, id);
        const value = await work(room, tx);
        await persist(tx, room);
        await tx.commit();
        return { room, value };
      } finally {
        tx.close();
      }
    });
  }
  async function insert(room: CreationRoom) {
    return serial(async () => {
      await (await database()).execute({
        sql: "INSERT INTO world_rooms VALUES (?, ?, ?, ?, ?)",
        args: [
          room.id,
          room.ownerId,
          JSON.stringify(room),
          JSON.stringify(roomListing(room)),
          room.updatedAt,
        ],
      });
      return room;
    });
  }
  function fresh(ownerId: string, input: unknown): CreationRoom {
    const sourceTemplateId =
      typeof input === "object" &&
      input &&
      "sourceTemplateId" in input &&
      typeof input.sourceTemplateId === "string"
        ? idSchema.parse(input.sourceTemplateId)
        : undefined;
    const config = configSchema.parse(input);
    return {
      id: randomUUID(),
      ownerId,
      kind: "novel",
      config,
      ...(sourceTemplateId ? { sourceTemplateId } : {}),
      version: 1,
      snapshots: [{ version: 1, config: structuredClone(config) }],
      status: "draft",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    change,
    create: (ownerId: string, input: unknown) => insert(fresh(ownerId, input)),
    async get(ownerId: string, id: string) {
      return (await change(ownerId, id, () => {})).room;
    },
    async list(ownerId: string) {
      const result = await (await database()).execute({
        sql: "SELECT listing FROM world_rooms WHERE owner_id = ? AND json_extract(listing, '$.kind') = 'novel' ORDER BY updated_at DESC LIMIT 200",
        args: [ownerId],
      });
      return result.rows.map(
        (row) => JSON.parse(String(row.listing)) as RoomListItem,
      );
    },
    async update(
      ownerId: string,
      id: string,
      input: unknown,
      expectedVersion: number,
    ) {
      const config = configSchema.parse(input);
      return (
        await change(ownerId, id, (room) => {
          if (room.version !== expectedVersion)
            throw new CreationError(
              "conflict",
              "设定已更新，请刷新后重试",
              409,
            );
          if (room.status === "ended")
            throw new CreationError(
              "ended",
              "作品已结束，复制为新作品后再编辑",
            );
          room.config = config;
          room.version += 1;
          room.snapshots.push({
            version: room.version,
            config: structuredClone(config),
          });
          room.updatedAt = new Date().toISOString();
        })
      ).room;
    },
    async rename(ownerId: string, id: string, title: string) {
      return (
        await change(ownerId, id, (room) => {
          room.config.title = title;
          room.updatedAt = new Date().toISOString();
        })
      ).room;
    },
    async end(ownerId: string, id: string) {
      return (
        await change(ownerId, id, (room) => {
          room.status = "ended";
          room.updatedAt = new Date().toISOString();
        })
      ).room;
    },
    async reopen(ownerId: string, id: string) {
      return (
        await change(ownerId, id, (room) => {
          room.status = "active";
          room.updatedAt = new Date().toISOString();
        })
      ).room;
    },
    async remove(ownerId: string, id: string) {
      await change(ownerId, id, async (_room, tx) => {
        await tx.execute({
          sql: "DELETE FROM world_rooms WHERE id = ? AND owner_id = ?",
          args: [id, ownerId],
        });
      });
    },
    async presets(ownerId: string) {
      const rows = await (await database()).execute({
        sql: "SELECT id, data FROM world_presets WHERE owner_id = ? ORDER BY rowid DESC",
        args: [ownerId],
      });
      return rows.rows.map(
        (row) =>
          ({
            ...presetInputSchema.parse(JSON.parse(String(row.data))),
            id: String(row.id),
          }) as CreationPreset,
      );
    },
    async savePreset(ownerId: string, input: unknown, id?: string) {
      const preset = presetInputSchema.parse(input);
      return serial(async () => {
        const db = await database();
        const presetId = id ?? randomUUID();
        if (id) {
          const result = await db.execute({
            sql: "UPDATE world_presets SET data = ? WHERE id = ? AND owner_id = ?",
            args: [JSON.stringify(preset), id, ownerId],
          });
          if (!result.rowsAffected)
            throw new CreationError("not_found", "预设不存在", 404);
        } else
          await db.execute({
            sql: "INSERT INTO world_presets VALUES (?, ?, ?)",
            args: [presetId, ownerId, JSON.stringify(preset)],
          });
        return { ...preset, id: presetId } as CreationPreset;
      });
    },
    async removePreset(ownerId: string, id: string) {
      await (await database()).execute({
        sql: "DELETE FROM world_presets WHERE id = ? AND owner_id = ?",
        args: [id, ownerId],
      });
    },
  };
}
export type CreationStore = ReturnType<typeof createCreationStore>;
let client: Client | undefined;
export function getCreationDatabase() {
  if (!client) {
    const url =
      process.env.GROUP_CHAT_DATABASE_URL || "file:./db/group-chat.db";
    if (url.startsWith("file:"))
      mkdirSync(dirname(resolve(url.slice(5))), { recursive: true });
    client = createClient({
      url,
      authToken: process.env.GROUP_CHAT_DATABASE_TOKEN,
    });
  }
  return client;
}

export const creationStore = createCreationStore(getCreationDatabase);
