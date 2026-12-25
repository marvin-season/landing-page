import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  exportNovelHistory,
  type HistoryCursor,
  type HistorySummary,
  observeNovelHistory,
  readNovelHistory,
  startNovelHistory,
} from "./novel-history-store";

const source = { id: "chapter", title: "第一章", text: "原来这是一座空房子。" };

function start(key: string, id: string) {
  return startNovelHistory(
    {
      key,
      id,
      createdAt: 10,
      label: "润色本章",
      question: "调整语气",
      status: "completed",
      tools: [],
      hasResult: true,
    },
    { kind: "rewrite" },
    [source],
    { raw: "润色后的正文。" },
  );
}

function page(key: string, cursor?: HistoryCursor) {
  return new Promise<{ entries: HistorySummary[]; next?: HistoryCursor }>(
    (resolve, reject) => {
      const subscription = observeNovelHistory(key, cursor).subscribe({
        next(value) {
          subscription.unsubscribe();
          resolve(value);
        },
        error: reject,
      });
    },
  );
}

test("history pages stay separate from prose, deduplicate sources, and do not skip tied timestamps", async () => {
  const key = "author:paging";
  await Promise.all(
    Array.from({ length: 22 }, (_, i) =>
      start(key, String(i).padStart(2, "0")),
    ),
  );
  const first = await page(key);
  assert.equal(first.entries.length, 20);
  assert.equal(first.entries[0]?.id, "21");
  assert.equal(Object.hasOwn(first.entries[0], "raw"), false);
  assert.ok(first.next);
  assert.deepEqual(
    (await page(key, first.next)).entries.map(({ id }) => id),
    ["01", "00"],
  );
  assert.deepEqual((await readNovelHistory(key, "00"))?.sources, [source]);
  assert.equal(await readNovelHistory("different:paging", "00"), undefined);
  const archive = JSON.parse(await (await exportNovelHistory(key)).text());
  assert.equal(archive.snapshots.length, 1);
  assert.equal(archive.details.length, 22);
});

test("duplicate startNovelHistory keeps the first saved entry idempotent", async () => {
  const key = "author:recovery";
  await start(key, "run");
  await start(key, "run");
  const history = await page(key);
  assert.equal(history.entries.length, 1);
  assert.equal((await readNovelHistory(key, "run"))?.raw, "润色后的正文。");
});
