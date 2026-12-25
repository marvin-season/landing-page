import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createChapterDraftBackup } from "./chapter-draft-backup";
import {
  readChapterEditorDraft,
  writeChapterEditorDraft,
} from "./chapter-editor-drafts";
import type { Novel } from "./model";
import { readNovelHistory } from "./novel-history-store";
import {
  createNovelRecord,
  flushSavedChapterHistory,
  loadVersionedNovel,
  novels,
  persistNovelRecord,
  pruneBookVersions,
  readBookVersion,
} from "./novel-local-store";
import { readNovelRun, replaceNovelRun } from "./novel-run-client";
import { purgeNovelArchive } from "./purge-novel-archive";

const original: Novel = {
  title: "旧港",
  style: "第一人称",
  outline: "归航",
  words: "1000",
  chapterGoal: "",
  chapters: [
    {
      id: "a",
      title: "潮起",
      text: "潮起。",
      brief: "写风浪",
      targetWords: "1200",
    },
    { id: "b", title: "归航", text: "归航。" },
  ],
  checkpoint: { throughChapterId: "a", summary: "海上" },
};
const isCurrent = () => true;
test("merge, delete, and restore preserve every manuscript and its plot commit", async () => {
  const key = "author:revision";
  await createNovelRecord({ key, novel: original, version: "initial" });
  const chapters = [{ ...original.chapters[0], text: "合章。" }];
  const merged = { ...original, chapters, checkpoint: undefined };
  await persistNovelRecord(
    { key, novel: merged, version: "merged" },
    {
      expectedVersion: "initial",
      isCurrent,
      chapterLineage: [{ from: ["a", "b"], to: ["a"] }],
      historyCommit: {
        label: "合并章节",
        operation: { kind: "merge" },
        sources: original.chapters,
        results: chapters,
        raw: "合章。",
        tools: [],
      },
    },
  );
  const deleted = { ...merged, chapters: [] };
  await persistNovelRecord(
    { key, novel: deleted, version: "deleted" },
    { expectedVersion: "merged", isCurrent },
  );
  await flushSavedChapterHistory(key);
  assert.deepEqual((await readNovelHistory(key, "merged"))?.results, chapters);
  const first = await readBookVersion(key, 1);
  assert.deepEqual(first.novel, original);
  await persistNovelRecord(
    { key, novel: first.novel, version: "restored" },
    { isCurrent, expectedVersion: "deleted", restoredLineage: first.lineage },
  );
  assert.deepEqual((await readBookVersion(key, 2)).novel, merged);
  assert.deepEqual((await readBookVersion(key, 3)).novel, deleted);
  assert.deepEqual(await readBookVersion(key, 4), first);
  await assert.rejects(readBookVersion("another:revision", 1));
});
test("legacy previous and current survive initialization and a raced write cannot add a revision", async () => {
  const key = "author:old";
  const previous = { ...original, title: "旧名" };
  await novels.add({ key, novel: original, previous, version: "a" });
  await Promise.all([loadVersionedNovel(key), loadVersionedNovel(key)]);
  assert.deepEqual((await readBookVersion(key, 1)).novel, previous);
  assert.deepEqual((await readBookVersion(key, 2)).novel, original);
  const results = await Promise.allSettled(
    ["一", "二"].map((title) =>
      persistNovelRecord(
        { key, novel: { ...original, title }, version: title },
        { expectedVersion: "a", isCurrent },
      ),
    ),
  );
  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assert.deepEqual(
    (await readBookVersion(key, 3)).novel,
    (await novels.get(key))?.novel,
  );
  await assert.rejects(readBookVersion(key, 4));
});
test("typing and timestamp writes preserve inputs at the next commit without duplicating chapters", async () => {
  const key = "author:inputs";
  await createNovelRecord({ key, novel: original, version: "1" });
  const typed = { ...original, chapterGoal: "回家" };
  await persistNovelRecord(
    { key, novel: typed, version: "2" },
    { expectedVersion: "1", isCurrent, inputOnly: true },
  );
  const imported = { ...original, chapters: [], title: "导入" };
  await persistNovelRecord(
    { key, novel: imported, version: "3" },
    { expectedVersion: "2", isCurrent },
  );
  assert.deepEqual((await readBookVersion(key, 2)).novel, typed);
  await persistNovelRecord(
    { key, novel: { ...imported, syncedAt: 10 }, version: "4" },
    { expectedVersion: "3", isCurrent },
  );
  await assert.rejects(readBookVersion(key, 4));
});

test("a failed history write rolls back the manuscript and version together", async () => {
  const key = "author:rollback";
  await createNovelRecord({ key, novel: original, version: "1" });
  const next = { ...original, chapters: [] };
  // IndexedDB rejects non-cloneable metadata after the manifest and head writes.
  await assert.rejects(
    persistNovelRecord(
      { key, novel: next, version: "2" },
      {
        expectedVersion: "1",
        isCurrent,
        historyCommit: {
          label: "合并章节",
          operation: { kind: "merge" },
          sources: original.chapters,
          results: [],
          raw: "",
          tools: [
            { id: "test", name: "tool", state: "done", output: () => {} },
          ],
        },
      },
    ),
  );
  assert.equal((await novels.get(key))?.version, "1");
  await assert.rejects(readBookVersion(key, 2));
  await persistNovelRecord(
    { key, novel: next, version: "2" },
    { expectedVersion: "1", isCurrent },
  );
  assert.deepEqual((await readBookVersion(key, 2)).novel, next);
});

test("permanent cleanup is retryable and removes only the selected local book", async () => {
  const key = "author:purge";
  const other = "author:purge-other";
  for (const id of [key, other]) {
    await createNovelRecord({ key: id, novel: original, version: "1" });
    await persistNovelRecord(
      {
        key: id,
        version: id,
        novel: {
          ...original,
          chapters: [{ ...original.chapters[0], text: "edited" }],
        },
      },
      { expectedVersion: "1", archiveChapterId: "a", isCurrent },
    );
    await flushSavedChapterHistory(id);
    await writeChapterEditorDraft(id, "a", "草稿");
    const backup = createChapterDraftBackup(id, () => {});
    backup.start({ chapter: original.chapters[0], version: 1, manual: true });
    backup.write("续写");
    await backup.flush();
    await replaceNovelRun({
      key: id,
      createdAt: 1,
      request: {
        roomId: id,
        runId: "run",
        version: 1,
        task: "chapter",
        prompt: "续写",
      },
      run: {},
    });
  }
  await assert.rejects(
    purgeNovelArchive(key, {
      removeItem() {
        throw new Error("storage unavailable");
      },
    }),
  );
  assert.ok(await novels.get(key));
  const removed = new Set<string>();
  await purgeNovelArchive(key, { removeItem: (id) => removed.add(id) });
  assert.ok(removed.has(`novel-pending:v1:${key}`));
  assert.equal(removed.has(`novel-pending:v1:${other}`), false);
  assert.equal(await novels.get(key), undefined);
  await assert.rejects(readBookVersion(key, 1));
  assert.equal(await readNovelHistory(key, key), undefined);
  assert.equal(await readChapterEditorDraft(key, "a"), undefined);
  assert.equal(await createChapterDraftBackup(key, () => {}).read(), null);
  assert.equal(await readNovelRun(key), undefined);
  assert.ok(await readBookVersion(other, 2));
  assert.ok(await readNovelHistory(other, other));
  assert.equal(await readChapterEditorDraft(other, "a"), "草稿");
  assert.ok(await readNovelRun(other));
});

test("pruneBookVersions trims oldest revisions while keeping texts referenced by retained versions", async () => {
  const key = "author:prune";
  await createNovelRecord({ key, novel: original, version: "v1" });
  let expected = "v1";
  for (let i = 2; i <= 5; i++) {
    const version = `v${i}`;
    await persistNovelRecord(
      {
        key,
        version,
        novel: {
          ...original,
          chapters: [
            { ...original.chapters[0], text: `改写 ${i}` },
            original.chapters[1],
          ],
        },
      },
      { expectedVersion: expected, isCurrent },
    );
    expected = version;
  }
  const removed = await pruneBookVersions(key, 2);
  assert.equal(removed, 3);
  await assert.rejects(readBookVersion(key, 1));
  await assert.rejects(readBookVersion(key, 3));
  const v4 = await readBookVersion(key, 4);
  const v5 = await readBookVersion(key, 5);
  assert.equal(v4.novel.chapters[0].text, "改写 4");
  assert.equal(v4.novel.chapters[1].text, "归航。");
  assert.equal(v5.novel.chapters[0].text, "改写 5");
  assert.equal(v5.novel.chapters[1].text, "归航。");
});
