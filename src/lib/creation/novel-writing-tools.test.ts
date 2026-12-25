import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allowedWritingSkillIds,
  createNovelWritingTools,
  skillPoolFromPrompt,
  writingToolScopeForTask,
} from "./novel-writing-tools";

test("an empty or out-of-scope selection does not expose a writing tool", () => {
  assert.deepEqual(allowedWritingSkillIds([], "chapter"), []);
  assert.equal(createNovelWritingTools(undefined, "chapter"), undefined);
  assert.equal(createNovelWritingTools(["chapter-hook"], "rewrite"), undefined);
  assert.deepEqual(
    allowedWritingSkillIds(["dialogue-first", "missing"], "rewrite"),
    ["dialogue-first"],
  );
});

test("apply_writing_skill only mounts skills from the pool", async () => {
  const tools = createNovelWritingTools(["scene-driven"], "chapter");
  const execute = tools?.apply_writing_skill.execute;
  assert.ok(execute);
  const mounted = await execute({ skillId: "scene-driven" }, {} as never);
  assert.ok(mounted && typeof mounted === "object" && "id" in mounted);
  assert.equal(mounted.id, "scene-driven");
  const rejected = await execute({ skillId: "dialogue-first" }, {} as never);
  assert.ok(rejected && typeof rejected === "object" && "error" in rejected);
  assert.equal(rejected.error, true);
});

test("skillPoolFromPrompt reads skillCatalog ids", () => {
  assert.deepEqual(
    skillPoolFromPrompt(
      JSON.stringify({
        skillCatalog: [{ id: "scene-driven" }, { id: "chapter-hook" }],
      }),
    ),
    ["scene-driven", "chapter-hook"],
  );
  assert.deepEqual(
    skillPoolFromPrompt('{"skillCatalog":[],"skills":["scene-driven"]}'),
    [],
  );
  assert.equal(writingToolScopeForTask("summary"), null);
  assert.equal(writingToolScopeForTask("chapter"), "chapter");
});
