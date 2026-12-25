import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPendingResultBackup } from "./pending-result-backup";

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  };
}

test("selection and plot pending results survive a reload per room in IndexedDB", async () => {
  const storage = memoryStorage();
  const open = (key = "author:room") =>
    createPendingResultBackup(
      key,
      () => storage,
      () => {},
    );

  const selection = open();
  selection.write({
    kind: "selection",
    chapterId: "c1",
    chapterTitle: "第1章",
    range: { start: 2, end: 8 },
    baseText: "abcdefgh",
    preview: "替换",
    version: 3,
    incomplete: true,
  });
  await selection.flush();
  assert.deepEqual(await open().load(), {
    kind: "selection",
    chapterId: "c1",
    chapterTitle: "第1章",
    range: { start: 2, end: 8 },
    baseText: "abcdefgh",
    preview: "替换",
    version: 3,
    incomplete: true,
  });
  assert.equal(await open("author:other").load(), null);

  const plot = open();
  plot.write({
    kind: "plot",
    mode: "merge",
    ids: ["a", "b", "c"],
    requirements: "去重",
    draft: {
      mode: "merge",
      chapters: [{ id: "n", title: "第1章", text: "合并正文" }],
    },
    version: 4,
  });
  await plot.flush();
  const restored = await open().load();
  assert.ok(restored?.kind === "plot");
  assert.deepEqual(restored.ids, ["a", "b", "c"]);
  plot.clear();
  await plot.flush();
  assert.equal(await open().load(), null);
});

test("pending result backup migrates legacy localStorage data into IndexedDB and cleans up", async () => {
  const storage = memoryStorage();
  const key = "author:legacy-migrate";
  const legacyPayload = {
    kind: "selection",
    chapterId: "c2",
    chapterTitle: "第2章",
    baseText: "旧正文",
    preview: "新正文",
    version: 1,
  };
  storage.setItem(`novel-pending:v1:${key}`, JSON.stringify(legacyPayload));
  const backup = createPendingResultBackup(
    key,
    () => storage,
    () => {},
  );
  const loaded = await backup.load();
  assert.deepEqual(loaded, legacyPayload);
  assert.equal(storage.entries.has(`novel-pending:v1:${key}`), false);
});
