import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@libsql/client";
import { createWorldHandlers } from "./http";
import { WorldError, type WorldRoom } from "./model";
import { createWorldStore, roomListing } from "./store";
import { exampleWorld } from "./world-templates";

function memoryStore() {
  const client = createClient({ url: ":memory:" });
  return {
    client,
    store: createWorldStore(() => client),
  };
}

test("rooms are always created as novel and listings ignore legacy non-novel records", async () => {
  const { client, store } = memoryStore();
  try {
    const created = await store.create("alice", exampleWorld);
    assert.equal(created.kind, "novel");

    const legacyScript = {
      ...created,
      id: "legacy-script",
      kind: "script",
    };
    await client.execute({
      sql: "INSERT INTO world_rooms VALUES (?, ?, ?, ?, ?)",
      args: [
        legacyScript.id,
        "alice",
        JSON.stringify(legacyScript),
        JSON.stringify({
          ...roomListing(created),
          id: legacyScript.id,
          kind: "script",
        }),
        legacyScript.updatedAt,
      ],
    });

    const list = await store.list("alice");
    assert.deepEqual(
      list.map((item) => item.id),
      [created.id],
    );
    await assert.rejects(
      store.get("alice", legacyScript.id),
      (error: unknown) => error instanceof WorldError && error.status === 404,
    );
  } finally {
    client.close();
  }
});

test("room ownership, version snapshots, rename, end and presets lifecycle", async () => {
  const { client, store } = memoryStore();
  try {
    const room = await store.create("alice", exampleWorld);
    await assert.rejects(
      store.get("bob", room.id),
      (error: unknown) => error instanceof WorldError && error.status === 404,
    );

    const updated = await store.update(
      "alice",
      room.id,
      { ...room.config, rules: "新增一条规则" },
      1,
    );
    assert.equal(updated.version, 2);
    assert.equal(updated.snapshots.length, 2);

    await assert.rejects(
      store.update("alice", room.id, room.config, 1),
      (error: unknown) =>
        error instanceof WorldError && error.code === "conflict",
    );

    const renamed = await store.rename("alice", room.id, "新书名");
    assert.equal(renamed.config.title, "新书名");

    const ended = await store.end("alice", room.id);
    assert.equal(ended.status, "ended");
    await assert.rejects(
      store.update("alice", room.id, ended.config, ended.version),
      (error: unknown) => error instanceof WorldError && error.code === "ended",
    );

    const preset = await store.savePreset("alice", {
      kind: "world",
      name: "我的预设",
      content: exampleWorld,
    });
    const presets = await store.presets("alice");
    assert.equal(presets.length, 1);
    assert.equal(presets[0]?.id, preset.id);
    await store.removePreset("alice", preset.id);
    assert.equal((await store.presets("alice")).length, 0);
  } finally {
    client.close();
  }
});

test("HTTP handlers enforce authentication, origin, ownership and novel room CRUD", async () => {
  const { client, store } = memoryStore();
  let user: string | null = null;
  const handle = createWorldHandlers({
    store,
    complete: async () => ({ text: "OK" }),
    models: async () => ["deepseek/deepseek-chat"],
    getUser: async () => user,
  });

  try {
    const unauth = await handle(
      new Request("http://localhost/api/group-chat/rooms"),
      ["rooms"],
    );
    assert.equal(unauth.status, 401);

    user = "alice";
    const badOrigin = await handle(
      new Request("http://localhost/api/group-chat/rooms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "https://evil.example",
        },
        body: JSON.stringify(exampleWorld),
      }),
      ["rooms"],
    );
    assert.equal(badOrigin.status, 403);

    const createRes = await handle(
      new Request("http://localhost/api/group-chat/rooms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost",
        },
        body: JSON.stringify(exampleWorld),
      }),
      ["rooms"],
    );
    assert.equal(createRes.status, 201);
    const { room } = (await createRes.json()) as { room: WorldRoom };
    assert.equal(room.kind, "novel");

    const scriptRunRes = await handle(
      new Request(`http://localhost/api/group-chat/rooms/${room.id}/runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost",
        },
        body: JSON.stringify({}),
      }),
      ["rooms", room.id, "runs"],
    );
    assert.equal(scriptRunRes.status, 405);

    user = "bob";
    const forbiddenRoom = await handle(
      new Request(`http://localhost/api/group-chat/rooms/${room.id}`),
      ["rooms", room.id],
    );
    assert.equal(forbiddenRoom.status, 404);

    user = "alice";
    const deleteRes = await handle(
      new Request(`http://localhost/api/group-chat/rooms/${room.id}`, {
        method: "DELETE",
        headers: { origin: "http://localhost" },
      }),
      ["rooms", room.id],
    );
    assert.equal(deleteRes.status, 200);
  } finally {
    client.close();
  }
});
