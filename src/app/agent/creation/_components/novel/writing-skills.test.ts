import assert from "node:assert/strict";
import { test } from "node:test";
import { writingSkillDefinitions } from "@/lib/creation/writing-skills";
import {
  normalizeSkillIds,
  resolveWritingSkillCatalog,
  resolveWritingSkills,
  writingSkillCatalogField,
  writingSkills,
  writingSkillsField,
} from "./writing-skills";

test("normalizeSkillIds keeps known ids and drops duplicates", () => {
  assert.deepEqual(normalizeSkillIds(undefined), []);
  assert.deepEqual(
    normalizeSkillIds([
      "missing",
      "chapter-hook",
      "scene-driven",
      "chapter-hook",
      "dialogue-first",
    ]),
    ["chapter-hook", "scene-driven", "dialogue-first"],
  );
});

test("resolveWritingSkills filters by scope and returns all selected skills", () => {
  const ids = writingSkills.map(({ id }) => id);
  assert.deepEqual(
    resolveWritingSkills(ids, "chapter").map(({ id }) => id),
    [
      "immersive-continuity",
      "scene-driven",
      "dialogue-first",
      "chapter-hook",
      "prose-imagery",
      "bilingual-preserve",
      "psychological-depth",
      "narrative-pacing",
      "desire-tension",
      "vulgar-contrast",
      "r-plus",
      "de-ai",
    ],
  );
  assert.deepEqual(
    resolveWritingSkills(ids, "rewrite").map(({ id }) => id),
    [
      "immersive-continuity",
      "scene-driven",
      "dialogue-first",
      "prose-imagery",
      "bilingual-preserve",
      "psychological-depth",
      "narrative-pacing",
      "desire-tension",
      "vulgar-contrast",
      "r-plus",
      "de-ai",
    ],
  );
  assert.deepEqual(
    resolveWritingSkills(ids, "plot").map(({ id }) => id),
    [
      "immersive-continuity",
      "scene-driven",
      "bilingual-preserve",
      "narrative-pacing",
    ],
  );
  assert.deepEqual(
    resolveWritingSkills(ids, ["chapter", "plot"]).map(({ id }) => id),
    [
      "immersive-continuity",
      "scene-driven",
      "dialogue-first",
      "chapter-hook",
      "prose-imagery",
      "bilingual-preserve",
      "psychological-depth",
      "narrative-pacing",
      "desire-tension",
      "vulgar-contrast",
      "r-plus",
      "de-ai",
    ],
  );
  assert.equal(writingSkillsField([], "chapter").skills, undefined);
  assert.equal(
    writingSkillsField(["scene-driven"], "plot").skills?.[0]?.id,
    "scene-driven",
  );
  assert.deepEqual(resolveWritingSkillCatalog([], "chapter"), []);
  assert.deepEqual(
    resolveWritingSkillCatalog(undefined, "chapter").map(({ id }) => id),
    ["immersive-continuity"],
  );
  assert.deepEqual(
    writingSkillCatalogField(["dialogue-first"], "rewrite").skillCatalog?.map(
      ({ id }) => id,
    ),
    ["dialogue-first"],
  );
  assert.equal(
    resolveWritingSkills(
      writingSkills.map(({ id }) => id),
      "chapter",
    ).length,
    writingSkills.length,
  );
});

test("defaults apply only before a selection is saved and respect the task scope", () => {
  const defaultIds = writingSkills
    .filter((skill) => skill.default_selected)
    .map(({ id }) => id);
  assert.deepEqual(defaultIds, ["immersive-continuity"]);
  assert.deepEqual(
    resolveWritingSkillCatalog(undefined, "chapter").map(({ id }) => id),
    ["immersive-continuity"],
  );
  assert.deepEqual(
    resolveWritingSkillCatalog(undefined, "rewrite").map(({ id }) => id),
    ["immersive-continuity"],
  );
  assert.deepEqual(
    resolveWritingSkillCatalog(undefined, "plot").map(({ id }) => id),
    ["immersive-continuity"],
  );
  assert.deepEqual(resolveWritingSkillCatalog([], "chapter"), []);

  const skill = writingSkillDefinitions.find(({ id }) => id === "chapter-hook");
  assert.ok(skill);
  skill.default_selected = true;
  try {
    assert.deepEqual(
      resolveWritingSkillCatalog(undefined, "chapter").map(({ id }) => id),
      ["immersive-continuity", "chapter-hook"],
    );
    assert.deepEqual(
      resolveWritingSkillCatalog(undefined, "rewrite").map(({ id }) => id),
      ["immersive-continuity"],
    );
  } finally {
    delete skill.default_selected;
  }
});
