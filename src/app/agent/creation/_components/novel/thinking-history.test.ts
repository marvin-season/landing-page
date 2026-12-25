import assert from "node:assert/strict";
import test from "node:test";
import {
  clearLegacyThinkingHistory,
  sanitizeThinkingTools,
  thinkingHistoryAnswer,
  thinkingHistoryLabel,
} from "./thinking-history";

test("sanitizeThinkingTools drops long skill instructions", () => {
  const tools = sanitizeThinkingTools([
    {
      id: "1",
      name: "apply_writing_skill",
      state: "done",
      input: { skillId: "chapter-hook" },
      output: {
        id: "chapter-hook",
        name: "章末钩子",
        instructions: "很长的技法正文".repeat(20),
      },
    },
  ]);
  assert.deepEqual(tools[0]?.output, {
    id: "chapter-hook",
    name: "章末钩子",
  });
});

test("thinkingHistoryLabel and clearLegacyThinkingHistory work cleanly", () => {
  const removed: string[] = [];
  clearLegacyThinkingHistory("owner:room", {
    removeItem(key) {
      removed.push(key);
    },
  });
  assert.deepEqual(removed, ["novel-thinking-history:v1:owner:room"]);
  assert.equal(
    thinkingHistoryLabel({ task: "chapter", chapterTitle: "夜雨" }),
    "夜雨",
  );
  assert.equal(
    thinkingHistoryLabel({
      task: "rewrite",
      chapterTitle: "夜雨",
      isPassage: true,
    }),
    "夜雨 · 段落润色",
  );
});

test("thinkingHistoryAnswer summarizes skills without prose", () => {
  assert.equal(
    thinkingHistoryAnswer({ tools: [], status: "completed" }),
    "未挂载技法；撰写完成",
  );
  assert.equal(
    thinkingHistoryAnswer({
      tools: [
        {
          id: "1",
          name: "apply_writing_skill",
          state: "done",
          output: { id: "chapter-hook", name: "章末钩子" },
        },
      ],
      status: "completed",
    }),
    "已挂载技法：章末钩子；撰写完成",
  );
});
