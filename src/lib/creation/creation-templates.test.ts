import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCreationTemplates } from "./creation-templates";

test("scans json world templates", () => {
  const templates = loadCreationTemplates();
  assert.ok(templates.length >= 1);
  assert.equal(
    new Set(templates.map((template) => template.id)).size,
    templates.length,
  );
  for (const template of templates) {
    assert.ok(template.config.title);
    assert.ok(template.description);
    assert.ok(template.details);
    assert.ok(template.config.characters.length >= 2);
    assert.equal(template.kind, "novel");
    for (const character of template.config.characters)
      assert.ok(character.avatar);
  }
  const lion = templates.find((template) => template.id === "lion-and-mouse");
  assert.equal(lion?.kind, "novel");
  assert.equal(lion?.config.title, "狮子与老鼠：未结的债");
  assert.equal(templates.length, 5);
});
