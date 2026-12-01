import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SUPER_ADMIN_USERNAME } from "@/lib/auth-users/store";
import { developmentSession } from "./dev-session";

describe("developmentSession", () => {
  it("returns the seed super admin only in development", () => {
    const now = Date.parse("2026-12-01T00:00:00.000Z");
    const session = developmentSession("development", now);

    assert.equal(session?.user.id, SUPER_ADMIN_USERNAME);
    assert.equal(session?.user.name, SUPER_ADMIN_USERNAME);
    assert.equal(session?.user.email, `${SUPER_ADMIN_USERNAME}@local.dev`);
    assert.equal(session?.expires, "2026-12-01T08:00:00.000Z");
  });

  it("stays disabled outside development", () => {
    assert.equal(developmentSession("production"), null);
    assert.equal(developmentSession("test"), null);
    assert.equal(developmentSession(undefined), null);
  });
});
