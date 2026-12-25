import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkGalleryAccess } from "./access";

describe("checkGalleryAccess", () => {
  it("returns unauthenticated when userId is missing or blank", async () => {
    const getRole = async () => "super_admin" as const;
    assert.deepEqual(await checkGalleryAccess({ userId: null, getRole }), {
      allowed: false,
      reason: "unauthenticated",
    });
    assert.deepEqual(await checkGalleryAccess({ userId: "   ", getRole }), {
      allowed: false,
      reason: "unauthenticated",
    });
  });

  it("allows only super_admin users", async () => {
    assert.deepEqual(
      await checkGalleryAccess({
        userId: "marvin",
        getRole: async () => "super_admin",
      }),
      { allowed: true, username: "marvin" },
    );

    for (const role of ["admin", "guest", null] as const) {
      assert.deepEqual(
        await checkGalleryAccess({
          userId: "alice",
          getRole: async () => role,
        }),
        { allowed: false, reason: "forbidden" },
      );
    }
  });

  it("fails closed when role lookup throws", async () => {
    assert.deepEqual(
      await checkGalleryAccess({
        userId: "marvin",
        getRole: async () => {
          throw new Error("storage_not_configured");
        },
      }),
      { allowed: false, reason: "forbidden" },
    );
  });
});
