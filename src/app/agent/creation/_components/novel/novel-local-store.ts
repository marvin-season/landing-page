import Dexie, { liveQuery, type Table } from "dexie";
import type { Chapter, Novel } from "./model";
import type { ChapterLineage } from "./novel-history-apply";
import type { HistoryCommit } from "./novel-history-commit";
import { manualSaveHistoryCommit } from "./novel-history-commit";
import { startNovelHistory } from "./novel-history-store";

type NovelRecord = {
  key: string;
  novel: Novel;
  previous?: Novel;
  lineage?: ChapterLineage[];
  version?: string;
  revision?: number;
};

type SavedChapter = {
  id: string;
  key: string;
  createdAt: number;
  before?: Chapter;
  after?: Chapter;
  afterId: string | null;
  commit?: HistoryCommit;
};

const db = new Dexie("world-novels");
db.version(1).stores({ novels: "key" });
db.version(2).stores({ savedChapters: "id, key" });
db.version(3).stores({
  revisions: "[key+number]",
  chapterTexts: "[key+id]",
});
type Revision = {
  key: string;
  number: number;
  label: string;
  createdAt: number;
  book: Omit<Novel, "chapters">;
  chapters: (Omit<Chapter, "text"> & { textId: string })[];
  lineage?: ChapterLineage[];
};
const revisions: Table<Revision, [string, number]> = db.table("revisions");
const chapterTexts: Table<{ key: string; id: string; text: string }> =
  db.table("chapterTexts");

export const novels: Table<NovelRecord, string> = db.table("novels");
const savedChapters: Table<SavedChapter, string> = db.table("savedChapters");
export const maxBookRevisions = 120;
export const changedInAnotherTab =
  "另一个标签页已保存此作品。请保留手头修改，刷新后核对最新正文。";

/** 当版本数超过上限时裁剪最早版本，并回收不再被引用的 chapterTexts。 */
export async function pruneBookVersions(
  key: string,
  maxRevisions = maxBookRevisions,
) {
  const all = await revisions
    .where("[key+number]")
    .between([key, 0], [key, Infinity])
    .toArray();
  if (all.length <= maxRevisions) return 0;
  const overflow = all.length - maxRevisions;
  const dropped = all.slice(0, overflow);
  const kept = all.slice(overflow);
  const referenced = new Set<string>();
  for (const rev of kept) {
    for (const chapter of rev.chapters) referenced.add(chapter.textId);
  }
  const orphanIds = new Set<string>();
  for (const rev of dropped) {
    for (const chapter of rev.chapters) {
      if (!referenced.has(chapter.textId)) orphanIds.add(chapter.textId);
    }
  }
  await revisions.bulkDelete(dropped.map((rev) => [key, rev.number]));
  if (orphanIds.size) {
    await chapterTexts.bulkDelete(
      Array.from(orphanIds, (id) => [key, id] as [string, string]),
    );
  }
  return dropped.length;
}

// The caller owns a single transaction for the new head, manifest and chapter text.
async function appendRevision(
  key: string,
  novel: Novel,
  label: string,
  lineage?: ChapterLineage[],
  parent?: Revision,
  previous?: Novel,
) {
  const { chapters, ...book } = novel;
  const old = new Map(
    previous?.chapters.map((chapter, i) => [
      chapter.id,
      { text: chapter.text, textId: parent?.chapters[i]?.textId },
    ]),
  );
  const bodies = [];
  const refs: Revision["chapters"] = [];
  for (const { text, ...chapter } of chapters) {
    const prior = old.get(chapter.id);
    let textId = prior?.textId;
    if (!textId || prior?.text !== text) {
      textId = crypto.randomUUID();
      bodies.push({ key, id: textId, text });
    }
    refs.push({ ...chapter, textId });
  }
  const revision: Revision = {
    key,
    number: (parent?.number ?? 0) + 1,
    createdAt: Date.now(),
    label,
    book,
    chapters: refs,
    lineage,
  };
  await chapterTexts.bulkAdd(bodies);
  await revisions.add(revision);
  if (revision.number > maxBookRevisions) {
    await pruneBookVersions(key);
  }
  return revision;
}

async function ensureHead(record: NovelRecord) {
  if (record.revision) {
    const head = await revisions.get([record.key, record.revision]);
    if (!head) throw new Error("无法读取作品版本。");
    return head;
  }
  const previous =
    record.previous &&
    (await appendRevision(record.key, record.previous, "旧版本地备份"));
  return appendRevision(
    record.key,
    record.novel,
    "初始存档",
    record.lineage,
    previous,
    record.previous,
  );
}

export function observeLocalBooks(ownerId: string) {
  const prefix = `${ownerId}:`;
  return liveQuery(() =>
    novels
      .where("key")
      .startsWith(prefix)
      .toArray()
      .then((rows) =>
        rows.map(({ key, novel }) => ({ key, title: novel.title })),
      ),
  );
}

export async function loadVersionedNovel(key: string, freezeInputs = false) {
  const saved = await novels.get(key);
  if (!saved || (saved.revision && !freezeInputs)) return saved;
  return db.transaction("rw", novels, revisions, chapterTexts, async () => {
    const record = await novels.get(key);
    if (!record) return record;
    let head = await ensureHead(record);
    if (freezeInputs) head = await freezeGenerationInputs(record, head);
    if (record.revision === head.number) return record;
    const initialized = { ...record, revision: head.number };
    await novels.put(initialized);
    return initialized;
  });
}

export function deleteNovelRecord(key: string) {
  return db.transaction(
    "rw",
    novels,
    revisions,
    chapterTexts,
    savedChapters,
    async () => {
      await revisions.where("key").equals(key).delete();
      await chapterTexts.where("key").equals(key).delete();
      await savedChapters.where("key").equals(key).delete();
      await novels.delete(key);
    },
  );
}

export function createNovelRecord(record: NovelRecord) {
  return db.transaction("rw", novels, revisions, chapterTexts, async () => {
    const head = await ensureHead(record);
    await novels.add({ ...record, revision: head.number });
  });
}

export function observeBookVersions(key: string, limit: number) {
  return liveQuery(() =>
    revisions
      .where("[key+number]")
      .between([key, 0], [key, Infinity])
      .reverse()
      .limit(limit)
      .toArray()
      .then((rows) =>
        rows.map(({ number, label, createdAt, chapters, book }) => ({
          number,
          label,
          createdAt,
          count: chapters.length,
          title: book.title,
        })),
      ),
  );
}

export async function readBookVersion(key: string, number: number) {
  return db.transaction("r", revisions, chapterTexts, async () => {
    const revision = await revisions.get([key, number]);
    if (!revision) throw new Error("找不到这个作品版本。");
    const bodies = await chapterTexts.bulkGet(
      revision.chapters.map(({ textId }) => [key, textId]),
    );
    const chapters = revision.chapters.map(({ textId, ...chapter }, i) => {
      const body = bodies[i];
      if (!body) throw new Error("版本缺少章节正文，无法恢复。");
      return { ...chapter, text: body.text };
    });
    return {
      novel: { ...revision.book, chapters },
      lineage: revision.lineage ?? [],
    };
  });
}

function freezeGenerationInputs(record: NovelRecord, head: Revision) {
  if (
    head.book.chapterGoal === record.novel.chapterGoal &&
    head.book.words === record.novel.words
  )
    return head;
  return appendRevision(
    record.key,
    record.novel,
    "修改续写要求或字数",
    record.lineage,
    head,
    record.novel,
  );
}

// Fast O(1) structural check before falling back to JSON comparison.
function sameManuscriptIgnoringInputs(left: Novel, right: Novel) {
  if (
    left.title === right.title &&
    left.style === right.style &&
    left.outline === right.outline &&
    left.skills === right.skills &&
    left.chapters === right.chapters &&
    left.background === right.background &&
    left.checkpoint === right.checkpoint
  )
    return true;
  return bookContent(left, true) === bookContent(right, true);
}

// Timestamps describe synchronization rather than the contents of a manuscript.
function bookContent(
  { updatedAt, syncedAt, ...book }: Novel,
  omitInputs = false,
) {
  return JSON.stringify(
    omitInputs ? { ...book, chapterGoal: "", words: "" } : book,
  );
}

export function persistNovelRecord(
  record: NovelRecord & { version: string },
  {
    versionLabel,
    restoredLineage,
    inputOnly,
    expectedVersion,
    chapterLineage,
    archiveChapterId,
    historyCommit,
    isCurrent,
  }: {
    versionLabel?: string;
    restoredLineage?: ChapterLineage[];
    inputOnly?: boolean;
    expectedVersion?: string;
    chapterLineage?: ChapterLineage[];
    archiveChapterId?: string;
    historyCommit?: HistoryCommit;
    isCurrent: () => boolean;
  },
) {
  return db.transaction(
    "rw",
    [novels, savedChapters, revisions, chapterTexts],
    async () => {
      const { key, novel, version } = record;
      const stored = await novels.get(key);
      if (!isCurrent() || stored?.version !== expectedVersion)
        throw new Error(changedInAnotherTab);
      const lineage =
        restoredLineage ??
        (chapterLineage?.length
          ? [...(stored?.lineage ?? []), ...chapterLineage]
          : stored?.lineage);
      let head = stored && (await ensureHead(stored));
      const onlyDraftInputs =
        inputOnly &&
        stored &&
        sameManuscriptIgnoringInputs(stored.novel, novel);
      if (stored && head && !onlyDraftInputs) {
        // Generation inputs autosave on each keystroke. Freeze the final values
        // before any operation that could overwrite them.
        head = await freezeGenerationInputs(stored, head);
        if (
          bookContent(stored.novel) !== bookContent(novel) ||
          restoredLineage
        ) {
          head = await appendRevision(
            key,
            novel,
            versionLabel ?? historyCommit?.label ?? "保存作品",
            lineage,
            head,
            stored.novel,
          );
        }
      }
      if (!head) head = await appendRevision(key, novel, "初始存档", lineage);
      await novels.put({ ...record, lineage, revision: head.number });

      if (historyCommit && !archiveChapterId) {
        await savedChapters.put({
          key,
          id: version,
          createdAt: Date.now(),
          afterId: null,
          commit: historyCommit,
        });
      }
      if (archiveChapterId) {
        const index = novel.chapters.findIndex(
          ({ id }) => id === archiveChapterId,
        );
        const after = novel.chapters[index];
        const before = stored?.novel.chapters.find(
          ({ id }) => id === archiveChapterId,
        );
        if (after && JSON.stringify(before) !== JSON.stringify(after)) {
          const afterId = novel.chapters[index - 1]?.id ?? null;
          // Keep the version with the successful save until it reaches the history database.
          await savedChapters.put({
            key,
            id: version,
            createdAt: Date.now(),
            before,
            after,
            afterId,
            commit:
              historyCommit ??
              manualSaveHistoryCommit({ before, after, afterId }),
          });
        }
      }
      return lineage;
    },
  );
}

export async function flushSavedChapterHistory(key: string) {
  const queued = savedChapters.where("key").equals(key);
  for (let item = await queued.first(); item; item = await queued.first()) {
    const { id, createdAt, before, after, afterId, commit } = item;
    if (!commit && !after) throw new Error("无法读取历史提交。");
    const payload =
      commit ?? manualSaveHistoryCommit({ before, after: after!, afterId });
    await startNovelHistory(
      {
        key,
        id,
        createdAt,
        label: payload.label,
        question: payload.question,
        answer: payload.answer,
        status: "completed",
        hasResult: true,
        tools: payload.tools,
        incomplete: payload.incomplete,
        kind:
          payload.operation.kind === "chapter-save"
            ? "chapter-save"
            : undefined,
      },
      payload.operation,
      payload.sources,
      { raw: payload.raw, results: payload.results },
    );
    await savedChapters.delete(id);
  }
}
