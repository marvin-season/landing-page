import assert from "node:assert/strict";
import { test } from "node:test";
import {
  exportNovelEpubBytes,
  exportNovelMarkdown,
} from "./export-novel-formats";
import type { Novel } from "./model";

const sampleNovel: Novel = {
  title: "雾港手记",
  style: "第三人称",
  outline: "大纲",
  words: "1000",
  chapterGoal: "",
  chapters: [
    { id: "1", title: "潮起", text: "第一段。\n\n第二段 <测试> & 符号。" },
    { id: "2", title: "第2章 归航", text: "风停了。" },
  ],
};

test("exportNovelMarkdown formats book title and chapter headings cleanly", () => {
  const md = exportNovelMarkdown(sampleNovel);
  assert.match(md, /^# 雾港手记\n\n## 第1章 潮起\n\n第一段。/);
  assert.match(md, /## 第2章 归航\n\n风停了。/);
});

test("exportNovelEpubBytes creates a valid EPUB3 ZIP starting with stored mimetype", () => {
  const bytes = exportNovelEpubBytes(sampleNovel);
  // ZIP local file header magic PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
  const decoded = new TextDecoder().decode(bytes);
  assert.ok(decoded.includes("mimetypeapplication/epub+zip"));
  assert.ok(decoded.includes("META-INF/container.xml"));
  assert.ok(decoded.includes("OEBPS/content.opf"));
  assert.ok(decoded.includes("OEBPS/chapter-0001.xhtml"));
  assert.ok(decoded.includes("&lt;测试&gt; &amp; 符号"));
});
