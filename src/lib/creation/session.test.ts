import assert from "node:assert/strict";
import { test } from "node:test";
import { exampleCreation } from "./creation-templates";
import type { CreationRoom } from "./model";
import { creationSessionId } from "./session";

function room(): CreationRoom {
  return {
    id: "test-room",
    ownerId: "alice",
    kind: "novel",
    config: structuredClone(exampleCreation),
    status: "active",
    version: 1,
    snapshots: [],
    createdAt: "2026-11-17T00:00:00.000Z",
    updatedAt: "2026-11-17T00:00:00.000Z",
  };
}

test("cache sessions stay stable across versions and isolate owners, rooms, roles, models and configuration", () => {
  const saved = room();
  const character = saved.config.characters[0];
  character.privateInfo = "PRIVATE_SESSION_TOKEN";
  const id = creationSessionId(saved, "writer", character.model);
  assert.doesNotMatch(id, /PRIVATE_SESSION_TOKEN|alice|test-room/);
  assert.ok(id.length <= 128);
  const progressed = structuredClone(saved);
  progressed.version++;
  assert.equal(creationSessionId(progressed, "writer", character.model), id);
  for (const other of [
    { ...saved, id: "other-room" },
    { ...saved, ownerId: "bob" },
    { ...saved, config: { ...saved.config, rules: "新的世界规则" } },
  ])
    assert.notEqual(creationSessionId(other, "writer", character.model), id);
  assert.notEqual(creationSessionId(saved, "writer", "another-model"), id);
  const editor = creationSessionId(saved, "editor", character.model);
  const archivist = creationSessionId(saved, "archivist", character.model);
  const extractor = creationSessionId(
    saved,
    "setting-extractor",
    character.model,
  );
  assert.equal(new Set([id, editor, archivist, extractor]).size, 4);
});
