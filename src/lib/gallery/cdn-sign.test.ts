import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createGalleryCdnReadUrl,
  getGalleryCdnConfig,
} from "~/server/gallery/r2";
import worker, { verifySignedToken } from "~/workers/gallery-cdn/src/index.mjs";

describe("Gallery CDN signed URLs & Worker verification", () => {
  const secret = "test-gallery-cdn-signing-secret-0123456789";

  it("parses CDN config and normalizes missing https scheme", () => {
    assert.equal(getGalleryCdnConfig({}), null);
    assert.deepEqual(
      getGalleryCdnConfig({
        GALLERY_CDN_BASE_URL: "cdn.mrvn.site/",
        GALLERY_CDN_SIGNING_SECRET: secret,
      }),
      {
        baseUrl: "https://cdn.mrvn.site",
        signingSecret: secret,
      },
    );
  });

  it("round-trips HMAC signed URLs between Next.js signer and Cloudflare Worker", async () => {
    const now = 1_800_000_000;
    const objectKey = "gallery/videos/001.mp4";
    const signedUrl = createGalleryCdnReadUrl(
      objectKey,
      { baseUrl: "https://cdn.mrvn.site", signingSecret: secret },
      900,
      now,
    );

    const parsed = new URL(signedUrl);
    assert.equal(parsed.pathname, "/gallery/videos/001.mp4");

    const expParam = parsed.searchParams.get("exp");
    const sigParam = parsed.searchParams.get("sig");

    assert.equal(
      await verifySignedToken({
        objectKey,
        expParam,
        sigParam,
        secret,
        nowSeconds: now + 300,
      }),
      true,
    );

    // Expired link rejected
    assert.equal(
      await verifySignedToken({
        objectKey,
        expParam,
        sigParam,
        secret,
        nowSeconds: now + 901,
      }),
      false,
    );

    // Different object key rejected
    assert.equal(
      await verifySignedToken({
        objectKey: "gallery/videos/002.mp4",
        expParam,
        sigParam,
        secret,
        nowSeconds: now + 100,
      }),
      false,
    );

    // Tampered signature rejected
    const badSig = `${sigParam?.slice(0, -1)}${sigParam?.endsWith("a") ? "b" : "a"}`;
    assert.equal(
      await verifySignedToken({
        objectKey,
        expParam,
        sigParam: badSig,
        secret,
        nowSeconds: now + 100,
      }),
      false,
    );
  });

  it("rejects unauthorized and path-traversal requests in Worker fetch handler", async () => {
    const env = { SIGNING_SECRET: secret };
    const forbiddenRes = await worker.fetch(
      new Request("https://cdn.mrvn.site/gallery/x/01.webp"),
      env,
      {},
    );
    assert.equal(forbiddenRes.status, 403);

    const emptyPathRes = await worker.fetch(
      new Request("https://cdn.mrvn.site/"),
      env,
      {},
    );
    assert.equal(emptyPathRes.status, 400);

    const backslashRes = await worker.fetch(
      new Request("https://cdn.mrvn.site/gallery/a%5cb.webp"),
      env,
      {},
    );
    assert.equal(backslashRes.status, 400);
  });
});
