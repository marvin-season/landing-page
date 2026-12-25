import assert from "node:assert/strict";
import { test } from "node:test";
import type { Novel } from "./model";
import {
  exportNovelWorkspace,
  parseNovelWorkspace,
} from "./novel-workspace-snapshot";

test("workspace snapshot round-trips full novel state including skills, brief, and checkpoint", () => {
  const novel: Novel = {
    title: "旧港夜航",
    style: "第一人称，冷峻克制",
    outline: "寻找失踪的灯塔守夜人",
    skills: ["immersive-continuity", "de-ai"],
    chapterGoal: "写主角登上灯塔顶层",
    words: "2500",
    chapters: [
      {
        id: "ch-1",
        title: "第1章 雾起",
        text: "港口被大雾笼罩。",
        brief: "交代码头异常",
        targetWords: "2000",
      },
      {
        id: "ch-2",
        title: "第2章 钟声",
        text: "子夜时分灯塔熄灭了。",
      },
    ],
    checkpoint: { throughChapterId: "ch-1", summary: "主角抵达旧港。" },
    background: { format: "text", summary: "前传背景摘要" },
  };

  const json = exportNovelWorkspace(novel);
  const restored = parseNovelWorkspace(json);

  assert.equal(restored.title, novel.title);
  assert.equal(restored.style, novel.style);
  assert.equal(restored.outline, novel.outline);
  assert.deepEqual(restored.skills, ["immersive-continuity", "de-ai"]);
  assert.equal(restored.chapterGoal, novel.chapterGoal);
  assert.equal(restored.words, "2500");
  assert.deepEqual(restored.chapters, novel.chapters);
  assert.deepEqual(restored.checkpoint, novel.checkpoint);
  assert.deepEqual(restored.background, novel.background);
  assert.equal(typeof restored.updatedAt, "number");
});

test("parseNovelWorkspace sanitizes unknown skills, invalid words, and dangling checkpoints", () => {
  const raw = JSON.stringify({
    format: "novel-workspace",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    novel: {
      title: "修复测试",
      style: "第三人称",
      outline: "大纲",
      skills: ["de-ai", "unknown-skill"],
      chapterGoal: "",
      words: "99999",
      chapters: [{ id: "c1", title: "第1章", text: "正文" }],
      checkpoint: { throughChapterId: "missing-id", summary: "悬空摘要" },
    },
  });
  const restored = parseNovelWorkspace(raw);
  assert.deepEqual(restored.skills, ["de-ai"]);
  assert.equal(restored.words, "1000");
  assert.equal(restored.checkpoint, undefined);

  assert.throws(() => parseNovelWorkspace("not json"), /无法解析工作区备份/);
  assert.throws(
    () => parseNovelWorkspace(JSON.stringify({ format: "other" })),
    /格式或版本不受支持/,
  );
});
