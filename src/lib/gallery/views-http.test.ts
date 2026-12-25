import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createGalleryViewStore } from "~/server/db/gallery-views";
import { createMemoryPrisma } from "~/server/db/memory";
import { createGalleryViewsHttpHandlers } from "./views-http";

describe("gallery views store & HTTP handlers", () => {
  let mem: Awaited<ReturnType<typeof createMemoryPrisma>>;

  before(async () => {
    mem = await createMemoryPrisma();
  });

  after(async () => {
    await mem.close();
  });

  it("increments view counts atomically and sorts popular items first", async () => {
    const store = createGalleryViewStore(() => mem.prisma);
    const handlers = createGalleryViewsHttpHandlers({
      getActor: async () => ({ id: "marvin", role: "super_admin" }),
      store,
    });

    const post = (body: Record<string, unknown>) =>
      handlers.recordView(
        new Request("https://app.test/api/gallery/views", {
          method: "POST",
          headers: {
            origin: "https://app.test",
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        }),
      );

    const r1 = await post({
      mediaKey: "gallery/x/01.webp",
      title: "01",
      album: "x",
      kind: "image",
    });
    assert.equal(r1.status, 200);
    assert.equal((await r1.json()).record.viewCount, 1);

    await post({
      mediaKey: "gallery/videos/001.mp4",
      title: "001",
      album: "videos",
      kind: "video",
    });
    const r2 = await post({
      mediaKey: "gallery/videos/001.mp4",
      title: "001",
      album: "videos",
      kind: "video",
    });
    assert.equal((await r2.json()).record.viewCount, 2);

    const listRes = await handlers.listViews(
      new Request("https://app.test/api/gallery/views"),
    );
    assert.equal(listRes.status, 200);
    const { records } = await listRes.json();
    assert.equal(records.length, 2);
    assert.equal(records[0].mediaKey, "gallery/videos/001.mp4");
    assert.equal(records[0].viewCount, 2);
    assert.equal(records[1].mediaKey, "gallery/x/01.webp");
    assert.equal(records[1].viewCount, 1);
  });

  it("blocks non-super_admin and cross-origin writes", async () => {
    const store = createGalleryViewStore(() => mem.prisma);

    const guestHandlers = createGalleryViewsHttpHandlers({
      getActor: async () => ({ id: "bob", role: "guest" }),
      store,
    });
    assert.equal(
      (
        await guestHandlers.listViews(
          new Request("https://app.test/api/gallery/views"),
        )
      ).status,
      403,
    );

    const adminHandlers = createGalleryViewsHttpHandlers({
      getActor: async () => ({ id: "marvin", role: "super_admin" }),
      store,
    });
    assert.equal(
      (
        await adminHandlers.recordView(
          new Request("https://app.test/api/gallery/views", {
            method: "POST",
            headers: {
              origin: "https://evil.test",
              "content-type": "application/json",
            },
            body: JSON.stringify({
              mediaKey: "gallery/x/01.webp",
              title: "01",
              album: "x",
              kind: "image",
            }),
          }),
        )
      ).status,
      403,
    );
  });
});
