import assert from "node:assert/strict";
import { test } from "node:test";
import {
  resolveWritingSkills,
  writingSkillsField,
} from "@/lib/creation/writing-skills";
import {
  deleteCustomWritingSkill,
  readCustomWritingSkills,
  saveCustomWritingSkill,
} from "./custom-writing-skills";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test("custom writing skills support create, update, delete, and prompt resolution", () => {
  const storage = memoryStorage();
  const created = saveCustomWritingSkill(
    {
      name: "古风白描",
      description: "短句留白，少用现代心理词",
      appliesTo: ["chapter", "rewrite"],
      instructions:
        "以古典白描手法刻画动作与器物，句式短促克制，不用现代心理学名词。",
    },
    storage,
  );
  assert.equal(created.length, 1);
  assert.match(created[0].id, /^custom-/);

  const updated = saveCustomWritingSkill(
    {
      id: created[0].id,
      name: "古风白描 · 强化",
      description: "短句留白",
      appliesTo: ["chapter"],
      instructions: "全文坚持短句白描，避免现代口癖。",
    },
    storage,
  );
  assert.equal(updated.length, 1);
  assert.equal(updated[0].name, "古风白描 · 强化");

  const resolved = resolveWritingSkills(
    ["immersive-continuity", updated[0].id],
    "chapter",
    readCustomWritingSkills(storage),
  );
  assert.deepEqual(
    resolved.map((item) => item.id),
    ["immersive-continuity", updated[0].id],
  );
  assert.equal(
    writingSkillsField([updated[0].id], "rewrite", updated).skills,
    undefined,
  );

  const afterDelete = deleteCustomWritingSkill(updated[0].id, storage);
  assert.equal(afterDelete.length, 0);

  const recreated = saveCustomWritingSkill(
    {
      name: "古风白描",
      description: "重新创建的同名技法",
      appliesTo: ["chapter"],
      instructions: "全新的写作指令。",
    },
    storage,
  );
  assert.equal(recreated.length, 1);
  assert.notEqual(recreated[0].id, created[0].id);
});
