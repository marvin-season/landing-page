import assert from "node:assert/strict";
import { test } from "node:test";
import { parseChapterReview } from "./novel-chapter-review";

test("parseChapterReview extracts structured issues and assigns ids", () => {
  const raw = JSON.stringify({
    summary: "整体推进顺畅，但有一处角色信息差穿帮。",
    issues: [
      {
        category: "character",
        severity: "high",
        quote: "他直接叫出了密室密码。",
        problem: "角色此前尚未得知密码。",
        suggestion: "删去直接报出密码的对白，改为根据门锁划痕试探。",
      },
    ],
  });
  const report = parseChapterReview(raw);
  assert.equal(report.summary, "整体推进顺畅，但有一处角色信息差穿帮。");
  assert.equal(report.issues.length, 1);
  assert.equal(report.issues[0].id, "issue-1");
  assert.equal(report.issues[0].severity, "high");
  assert.throws(() => parseChapterReview("not json"), /审稿体检/);
});
