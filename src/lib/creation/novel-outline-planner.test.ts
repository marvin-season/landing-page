import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Novel,
  reorderChapters,
} from "@/app/agent/creation/_components/novel/model";
import { parsePlannedOutline } from "./novel-outline-planner";

test("parsePlannedOutline extracts structured chapter plans and strips fences", () => {
  const raw =
    '```json\n{"chapters":[{"title":"第4章 潮信","brief":"主角在旧码头拦住走私船，发现船长隐瞒了失踪案线索。"}]}\n```';
  const plans = parsePlannedOutline(raw);
  assert.equal(plans.length, 1);
  assert.equal(plans[0].title, "第4章 潮信");
  assert.ok(plans[0].id.length > 0);
  assert.throws(() => parsePlannedOutline("not json"), /分章细纲/);
});

test("reorderChapters moves chapters, renumbers default titles, and keeps custom titles", () => {
  const novel: Novel = {
    title: "测试",
    style: "",
    outline: "",
    words: "1000",
    chapterGoal: "",
    chapters: [
      { id: "a", title: "第1章", text: "一" },
      { id: "b", title: "雾夜来客", text: "二" },
      { id: "c", title: "第3章", text: "三" },
    ],
  };
  const moved = reorderChapters(novel, 2, 0);
  assert.deepEqual(
    moved.chapters.map(({ id, title }) => ({ id, title })),
    [
      { id: "c", title: "第1章" },
      { id: "a", title: "第2章" },
      { id: "b", title: "雾夜来客" },
    ],
  );
  assert.equal(reorderChapters(novel, 1, 1), novel);
});
