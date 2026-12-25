import assert from "node:assert/strict";
import { test } from "node:test";
import { exampleCreation } from "./creation-templates";
import {
  applyStoryBibleUpdates,
  parseStoryBibleSuggestion,
} from "./story-bible-sync";

test("parseStoryBibleSuggestion filters unchanged, unknown characters, and duplicates", () => {
  const config = structuredClone(exampleCreation);
  const firstChar = config.characters[0];
  const raw = JSON.stringify({
    summary: "主角拿到钥匙并暴露了真实身份。",
    worldUpdates: [
      {
        field: "facts",
        value: `${config.facts}\n已获得旧港仓库钥匙。`,
        reason: "最新章节新发现",
      },
      { field: "scene", value: config.scene, reason: "未变化" },
    ],
    characterUpdates: [
      {
        characterId: firstChar.id,
        field: "publicInfo",
        value: "已在众人面前承认旧港出身。",
        reason: "对白中坦白",
      },
      {
        characterId: "non-existent-id",
        field: "goal",
        value: "忽略未知角色",
        reason: "无效",
      },
    ],
  });

  const suggestion = parseStoryBibleSuggestion(raw, config);
  assert.equal(suggestion.summary, "主角拿到钥匙并暴露了真实身份。");
  assert.equal(suggestion.worldUpdates.length, 1);
  assert.equal(suggestion.worldUpdates[0]?.field, "facts");
  assert.equal(suggestion.characterUpdates.length, 1);
  assert.equal(suggestion.characterUpdates[0]?.characterId, firstChar.id);

  const applied = applyStoryBibleUpdates(
    config,
    suggestion,
    new Set([suggestion.worldUpdates[0].id]),
  );
  assert.match(applied.facts, /旧港仓库钥匙/);
  assert.equal(applied.characters[0].publicInfo, firstChar.publicInfo);
});
