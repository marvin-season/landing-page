import assert from "node:assert/strict";
import { test } from "node:test";
import type { Novel } from "./model";
import { replaceNovelMatches, searchNovelChapters } from "./novel-search";

const sampleNovel: Novel = {
  title: "测试小说",
  style: "第三人称",
  outline: "大纲",
  words: "1000",
  chapterGoal: "",
  chapters: [
    { id: "c1", title: "第1章", text: "林雾走进旧港，LinWu 回头看了一眼。" },
    { id: "c2", title: "第2章", text: "雨越下越大，街角空无一人。" },
    { id: "c3", title: "第3章", text: "林雾推开门，桌上是 linwu 留下的字条。" },
  ],
};

test("searchNovelChapters finds matches across chapters with case option", () => {
  const insensitive = searchNovelChapters(sampleNovel.chapters, "linwu");
  assert.equal(insensitive.totalMatches, 2);
  assert.deepEqual(
    insensitive.groups.map((g) => g.chapterId),
    ["c1", "c3"],
  );
  const sensitive = searchNovelChapters(sampleNovel.chapters, "LinWu", {
    caseSensitive: true,
  });
  assert.equal(sensitive.totalMatches, 1);
  assert.equal(sensitive.groups[0]?.chapterId, "c1");
});

test("replaceNovelMatches updates only affected chapters and preserves untouched references", () => {
  const result = replaceNovelMatches(sampleNovel, "林雾", "沈雾");
  assert.equal(result.replacedCount, 2);
  assert.equal(result.affectedChapters, 2);
  assert.equal(
    result.novel.chapters[0].text,
    "沈雾走进旧港，LinWu 回头看了一眼。",
  );
  assert.equal(result.novel.chapters[1], sampleNovel.chapters[1]);
  assert.equal(
    result.novel.chapters[2].text,
    "沈雾推开门，桌上是 linwu 留下的字条。",
  );

  const single = replaceNovelMatches(sampleNovel, "林雾", "沈雾", {
    chapterIds: new Set(["c3"]),
  });
  assert.equal(single.replacedCount, 1);
  assert.equal(single.affectedChapters, 1);
  assert.equal(single.novel.chapters[0], sampleNovel.chapters[0]);
});
