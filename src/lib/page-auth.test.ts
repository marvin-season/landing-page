import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getAuthorizationUrl,
  getProtectedPage,
  getSafeReturnTo,
  isProtectedPath,
} from "./page-auth";

describe("isProtectedPath", () => {
  it("matches resume and gallery with and without locale prefix", () => {
    assert.equal(isProtectedPath("/resume"), true);
    assert.equal(isProtectedPath("/zh/resume"), true);
    assert.equal(isProtectedPath("/en/resume"), true);
    assert.equal(isProtectedPath("/zh/resume/"), true);
    assert.equal(isProtectedPath("/gallery"), true);
    assert.equal(isProtectedPath("/zh/gallery"), true);
    assert.equal(isProtectedPath("/en/gallery"), true);
    assert.equal(isProtectedPath("/zh/gallery/"), true);
  });

  it("matches agent and agent thread paths", () => {
    assert.equal(isProtectedPath("/agent"), true);
    assert.equal(isProtectedPath("/agent/thread-1"), true);
  });

  it("allows the worlds home while protecting the workspace below it", () => {
    assert.equal(isProtectedPath("/agent/creation"), false);
    assert.equal(isProtectedPath("/agent/creation/"), false);
    assert.equal(getSafeReturnTo("/agent/creation"), "/");
    for (const path of ["works", "templates", "room-1"]) {
      const pathname = `/agent/creation/${path}`;
      assert.equal(isProtectedPath(pathname), true);
      assert.equal(getSafeReturnTo(pathname), pathname);
    }
  });

  it("matches admin with and without locale prefix", () => {
    assert.equal(isProtectedPath("/admin"), true);
    assert.equal(isProtectedPath("/admin/users"), true);
    for (const prefix of ["", "/zh", "/en"]) {
      assert.equal(isProtectedPath(`${prefix}/admin/bookkeeping`), true);
      assert.equal(
        getSafeReturnTo(`${prefix}/admin/bookkeeping`),
        `${prefix}/admin/bookkeeping`,
      );
    }
    assert.equal(isProtectedPath("/zh/admin"), true);
    assert.equal(isProtectedPath("/zh/admin/users"), true);
  });

  it("keeps BBQ pages public with and without locale prefix", () => {
    for (const prefix of ["", "/zh", "/en"]) {
      for (const path of [
        "",
        "/menu",
        "/announcements",
        "/settings",
        "/orders/new",
        "/orders/order-1",
      ]) {
        assert.equal(isProtectedPath(`${prefix}/bookkeeping${path}`), false);
      }
    }
    assert.equal(isProtectedPath("/admin/bbq"), false);
    assert.equal(isProtectedPath("/admin/bbq/menu"), false);
    assert.equal(isProtectedPath("/admin/bbq/orders/new"), false);
    assert.equal(isProtectedPath("/admin/bbq/orders/order-1"), false);
    assert.equal(isProtectedPath("/zh/admin/bbq"), false);
    assert.equal(isProtectedPath("/zh/admin/bbq/orders/new"), false);
  });

  it("does not match public or lookalike paths", () => {
    assert.equal(isProtectedPath("/"), false);
    assert.equal(isProtectedPath("/agency"), false);
    assert.equal(isProtectedPath("/zh"), false);
    assert.equal(isProtectedPath("/zh/home"), false);
  });
});

describe("getProtectedPage", () => {
  it("returns locale config for resume, gallery, and admin and not for agent", () => {
    assert.equal(getProtectedPage("/zh/resume")?.locale, true);
    assert.equal(getProtectedPage("/zh/gallery")?.locale, true);
    assert.equal(getProtectedPage("/agent")?.locale, false);
    assert.equal(getProtectedPage("/admin")?.locale, true);
    assert.equal(getProtectedPage("/zh/admin")?.locale, true);
    assert.equal(getProtectedPage("/admin/bbq"), undefined);
  });
});

describe("getSafeReturnTo", () => {
  it("keeps protected relative paths", () => {
    assert.equal(getSafeReturnTo("/resume"), "/resume");
    assert.equal(getSafeReturnTo("/zh/resume"), "/zh/resume");
    assert.equal(getSafeReturnTo("/gallery"), "/gallery");
    assert.equal(getSafeReturnTo("/zh/gallery"), "/zh/gallery");
    assert.equal(getSafeReturnTo("/agent/thread-1"), "/agent/thread-1");
    assert.equal(getSafeReturnTo("/admin"), "/admin");
    assert.equal(getSafeReturnTo("/admin/users"), "/admin/users");
    assert.equal(getSafeReturnTo("/zh/admin"), "/zh/admin");
    assert.equal(getSafeReturnTo("/zh/admin/users"), "/zh/admin/users");
  });

  it("rejects public, absolute, and protocol-relative values", () => {
    assert.equal(getSafeReturnTo("/"), "/");
    assert.equal(getSafeReturnTo("/bookkeeping"), "/");
    assert.equal(getSafeReturnTo("/zh/bookkeeping/menu"), "/");
    assert.equal(getSafeReturnTo("/admin/bbq"), "/");
    assert.equal(getSafeReturnTo("/zh/admin/bbq/menu"), "/");
    assert.equal(getSafeReturnTo("https://evil.test/resume"), "/");
    assert.equal(getSafeReturnTo("//evil.test/resume"), "/");
    assert.equal(getSafeReturnTo("/agency"), "/");
    assert.equal(getSafeReturnTo(undefined), "/");
  });
});

describe("getAuthorizationUrl", () => {
  it("points at /auth with a sanitized returnTo", () => {
    assert.equal(
      getAuthorizationUrl("/agent/thread-1"),
      "/auth?returnTo=%2Fagent%2Fthread-1",
    );
    assert.equal(
      getAuthorizationUrl("https://evil.test"),
      "/auth?returnTo=%2F",
    );
  });

  it("keeps the locale from a localized return path or an explicit locale", () => {
    assert.equal(
      getAuthorizationUrl("/zh/resume"),
      "/zh/auth?returnTo=%2Fzh%2Fresume",
    );
    assert.equal(
      getAuthorizationUrl("/zh/gallery"),
      "/zh/auth?returnTo=%2Fzh%2Fgallery",
    );
    assert.equal(
      getAuthorizationUrl("/zh/admin/users"),
      "/zh/auth?returnTo=%2Fzh%2Fadmin%2Fusers",
    );
    assert.equal(
      getAuthorizationUrl("/agent", "zh"),
      "/zh/auth?returnTo=%2Fagent",
    );
    assert.equal(
      getAuthorizationUrl("/resume", "en"),
      "/auth?returnTo=%2Fresume",
    );
    assert.equal(
      getAuthorizationUrl("https://evil.test", "zh"),
      "/zh/auth?returnTo=%2F",
    );
    assert.equal(
      getAuthorizationUrl("/agent", "nope"),
      "/auth?returnTo=%2Fagent",
    );
  });
});
