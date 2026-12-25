import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { galleryIdbStore } from "./idb-store";

describe("galleryIdbStore", () => {
  beforeEach(async () => {
    await galleryIdbStore.clear();
  });

  it("stores, lists, and deletes local files and external URLs", async () => {
    const fileRecord = await galleryIdbStore.addLocalFile({
      file: new Blob(["binary-img"], { type: "image/webp" }),
      filename: "tokyo-night.webp",
      kind: "image",
      album: "旅行",
      width: 1200,
      height: 1600,
    });

    const urlRecord = await galleryIdbStore.addExternalUrl({
      url: "https://cdn.example.com/reel/teaser.mp4",
      album: "短片",
      title: "预告片",
    });

    assert.equal(fileRecord.source, "local-file");
    assert.equal(fileRecord.title, "tokyo-night");
    assert.equal(fileRecord.album, "旅行");

    assert.equal(urlRecord.source, "external-url");
    assert.equal(urlRecord.kind, "video");
    assert.equal(urlRecord.title, "预告片");

    const listed = await galleryIdbStore.list();
    assert.equal(listed.length, 2);

    await galleryIdbStore.remove(fileRecord.id);
    const remaining = await galleryIdbStore.list();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].id, urlRecord.id);
  });

  it("rejects non-http external URLs", async () => {
    await assert.rejects(
      () =>
        galleryIdbStore.addExternalUrl({
          url: "javascript:alert(1)",
        }),
      /有效/,
    );
  });
});
