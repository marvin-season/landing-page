import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GalleryAssetNotFound,
  type GalleryAssetRecord,
} from "~/server/db/gallery-assets";
import { createGalleryHttpHandlers, type GalleryActor } from "./http";

function createTestHarness(initialActor: GalleryActor, r2Enabled = true) {
  const rows = new Map<string, GalleryAssetRecord>();
  const deletedKeys: string[] = [];

  const handlers = createGalleryHttpHandlers({
    getActor: async () => initialActor,
    isR2Configured: () => r2Enabled,
    createId: () => "asset-1",
    store: {
      async list() {
        return Array.from(rows.values());
      },
      async create(input) {
        const record: GalleryAssetRecord = {
          id: input.id ?? "asset-1",
          objectKey: input.objectKey,
          posterKey: input.posterKey ?? null,
          album: input.album,
          title: input.title,
          kind: input.kind,
          mimeType: input.mimeType,
          width: input.width ?? null,
          height: input.height ?? null,
          duration: input.duration ?? null,
          sizeBytes: input.sizeBytes ?? null,
          createdAt: input.createdAt ?? "2026-12-25T00:00:00.000Z",
          createdBy: input.createdBy,
        };
        rows.set(record.id, record);
        return record;
      },
      async remove(id) {
        const existing = rows.get(id);
        if (!existing) throw new GalleryAssetNotFound(id);
        rows.delete(id);
        return existing;
      },
    },
    createUploadUrl: async (objectKey) =>
      `https://r2.signed.test/put/${encodeURIComponent(objectKey)}`,
    createReadUrl: async (objectKey) =>
      `https://r2.signed.test/get/${encodeURIComponent(objectKey)}`,
    deleteObject: async (objectKey) => {
      deletedKeys.push(objectKey);
    },
  });

  return { handlers, rows, deletedKeys };
}

describe("createGalleryHttpHandlers", () => {
  it("blocks unauthenticated and non-super_admin actors", async () => {
    for (const [actor, expected] of [
      [null, 401],
      [{ id: "bob", role: "guest" as const }, 403],
      [{ id: "alice", role: "admin" as const }, 403],
    ] as const) {
      const { handlers } = createTestHarness(actor);
      const res = await handlers.listAssets(
        new Request("https://app.test/api/gallery/assets"),
      );
      assert.equal(res.status, expected);
    }
  });

  it("enforces same-origin CSRF check on writes", async () => {
    const { handlers } = createTestHarness({
      id: "marvin",
      role: "super_admin",
    });
    const res = await handlers.requestUploadUrl(
      new Request("https://app.test/api/gallery/upload-url", {
        method: "POST",
        headers: {
          origin: "https://evil.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          filename: "a.webp",
          contentType: "image/webp",
        }),
      }),
    );
    assert.equal(res.status, 403);
  });

  it("signs upload URLs, commits metadata, lists signed assets, and deletes from DB + R2", async () => {
    const { handlers, deletedKeys } = createTestHarness({
      id: "marvin",
      role: "super_admin",
    });

    const uploadRes = await handlers.requestUploadUrl(
      new Request("https://app.test/api/gallery/upload-url", {
        method: "POST",
        headers: {
          origin: "https://app.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          filename: "sunset.webp",
          contentType: "image/webp",
          album: "x/travel",
        }),
      }),
    );
    assert.equal(uploadRes.status, 200);
    const uploadData = await uploadRes.json();
    assert.equal(uploadData.id, "asset-1");
    assert.equal(uploadData.kind, "image");
    assert.match(
      uploadData.objectKey,
      /^gallery\/x\/travel\/asset-1-sunset\.webp$/,
    );

    const commitRes = await handlers.commitAsset(
      new Request("https://app.test/api/gallery/assets", {
        method: "POST",
        headers: {
          origin: "https://app.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          id: uploadData.id,
          objectKey: uploadData.objectKey,
          album: uploadData.album,
          title: uploadData.title,
          kind: "image",
          mimeType: "image/webp",
          width: 1200,
          height: 1600,
          sizeBytes: 42000,
        }),
      }),
    );
    assert.equal(commitRes.status, 201);
    const commitData = await commitRes.json();
    assert.equal(commitData.item.source, "r2");
    assert.equal(commitData.item.albumLabel, "x / travel");

    const listRes = await handlers.listAssets(
      new Request("https://app.test/api/gallery/assets"),
    );
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.r2Enabled, true);
    assert.equal(listData.items.length, 1);

    const delRes = await handlers.deleteAsset(
      new Request("https://app.test/api/gallery/assets", {
        method: "DELETE",
        headers: {
          origin: "https://app.test",
          "content-type": "application/json",
        },
        body: JSON.stringify({ id: "asset-1" }),
      }),
    );
    assert.equal(delRes.status, 200);
    assert.deepEqual(deletedKeys, [uploadData.objectKey]);
  });
});
