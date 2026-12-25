import Dexie, { type Table } from "dexie";
import { z } from "zod";
import {
  novelRunPhase,
  novelRunToolCall,
} from "@/lib/creation/novel-run-contract";
import { plotModes } from "./plot-edit";

const chapterSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  text: z.string(),
  brief: z.string().optional(),
});

const historyCommitSchema = z.object({
  question: z.string().optional(),
  tools: z.array(
    novelRunToolCall.extend({
      output: z.unknown().optional(),
    }),
  ),
  answer: z.string().optional(),
  phase: novelRunPhase.optional(),
  incomplete: z.boolean().optional(),
});

const pendingSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("selection"),
    chapterId: z.string().min(1),
    chapterTitle: z.string(),
    range: z
      .object({
        start: z.number().int().nonnegative(),
        end: z.number().int().nonnegative(),
      })
      .optional(),
    baseText: z.string(),
    /** 基于未保存手动草稿润色时，记录对应的已保存章节正文，用于刷新后校验与恢复底稿。 */
    savedText: z.string().optional(),
    preview: z.string().min(1),
    version: z.number().int(),
    incomplete: z.boolean().optional(),
    /** 润色结果暂存的提交元数据；确认保存正文时才写入创作历史。 */
    historyCommit: historyCommitSchema.optional(),
  }),
  z.object({
    kind: z.literal("plot"),
    mode: z.enum(plotModes),
    ids: z.array(z.string().min(1)).min(1),
    requirements: z.string(),
    storageVersion: z.string().optional(),
    draft: z.object({
      mode: z.enum(plotModes),
      chapters: z.array(chapterSchema).min(1).max(2),
    }),
    version: z.number().int(),
    incomplete: z.boolean().optional(),
  }),
]);

export type PendingResultBackup = z.infer<typeof pendingSchema>;

const db = new Dexie("world-novel-pending-results");
db.version(1).stores({ pending: "roomKey" });
const pendingTable: Table<
  { roomKey: string; data: PendingResultBackup },
  string
> = db.table("pending");

export function deletePendingResultBackup(roomKey: string) {
  return pendingTable.delete(roomKey);
}

export function createPendingResultBackup(
  roomKey: string,
  storage: () => Pick<Storage, "getItem" | "setItem" | "removeItem">,
  onError: (failed: boolean) => void,
  { useIndexedDb = true }: { useIndexedDb?: boolean } = {},
) {
  const legacyKey = `novel-pending:v1:${roomKey}`;
  let pending: PendingResultBackup | null = null;
  let dirty = false;
  let latestWrite: Promise<void> | undefined;

  function readLegacy(): PendingResultBackup | null {
    try {
      const raw = storage().getItem(legacyKey);
      const value = raw ? pendingSchema.safeParse(JSON.parse(raw)) : null;
      return value?.success ? value.data : null;
    } catch {
      return null;
    }
  }

  function clearLegacy() {
    try {
      storage().removeItem(legacyKey);
    } catch {
      // ignore storage cleanup errors
    }
  }

  function persist() {
    if (!dirty) return latestWrite;
    dirty = false;
    if (!useIndexedDb) {
      try {
        if (pending) storage().setItem(legacyKey, JSON.stringify(pending));
        else storage().removeItem(legacyKey);
        onError(false);
      } catch {
        dirty = true;
        onError(true);
      }
      return undefined;
    }
    const next = pending;
    const tx = next
      ? pendingTable.put({ roomKey, data: next })
      : pendingTable.delete(roomKey);
    const write = tx.then(
      () => {
        if (latestWrite !== write) return;
        clearLegacy();
        onError(false);
      },
      () => {
        if (latestWrite !== write) return;
        dirty = true;
        onError(true);
      },
    );
    latestWrite = write;
    return write;
  }

  return {
    /** 同步读取当前内存缓存（或在非 IndexedDB 模式下直接读 storage）。 */
    read() {
      if (!useIndexedDb) {
        pending = readLegacy();
        return pending;
      }
      return pending;
    },
    /** 异步从 IndexedDB 读取，若发现旧 localStorage 残留则平滑迁入并清理。 */
    async load() {
      if (!useIndexedDb) {
        pending = readLegacy();
        return pending;
      }
      try {
        const stored = await pendingTable.get(roomKey);
        const parsed = stored ? pendingSchema.safeParse(stored.data) : null;
        if (parsed?.success) {
          pending = parsed.data;
          clearLegacy();
          return pending;
        }
      } catch {
        // fallback to legacy localStorage check
      }
      const legacy = readLegacy();
      if (legacy) {
        pending = legacy;
        dirty = true;
        await persist();
        return pending;
      }
      pending = null;
      return null;
    },
    write(next: PendingResultBackup) {
      pending = next;
      dirty = true;
      void persist();
      return !dirty;
    },
    flush: persist,
    clear() {
      pending = null;
      dirty = true;
      void persist();
    },
  };
}
