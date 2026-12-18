import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  createUser,
  getUserRole,
  listPublicUsers,
  loadAuthUsers,
  SUPER_ADMIN_USERNAME,
  updateUserPassword,
  verifyCredentials,
} from "~/server/db/auth-users";
import { setPrisma } from "~/server/db/client";
import { createMemoryPrisma } from "~/server/db/memory";

const opened: Array<{ close: () => Promise<void> }> = [];

async function useMemoryDb() {
  const memory = await createMemoryPrisma();
  opened.push(memory);
  setPrisma(memory.prisma);
  return memory;
}

afterEach(async () => {
  setPrisma(undefined);
  for (const memory of opened.splice(0)) await memory.close();
});

describe("auth user store", () => {
  it("seeds the super admin on first load", async () => {
    await useMemoryDb();
    const users = await loadAuthUsers();
    assert.deepEqual(
      users.map((user) => user.username),
      [SUPER_ADMIN_USERNAME],
    );
    assert.equal(await verifyCredentials("marvin", "super_marvin"), true);
    assert.equal(users[0]?.passwordHash.startsWith("scrypt$"), true);
    assert.deepEqual(listPublicUsers(users)[0]?.username, "marvin");
    assert.equal("passwordHash" in (listPublicUsers(users)[0] ?? {}), false);
  });

  it("does not replace an existing user document with the seed", async () => {
    const { prisma } = await useMemoryDb();
    await prisma.authUser.create({
      data: {
        username: "existing",
        passwordHash: "scrypt$keep",
        role: "super_admin",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    });

    const users = await loadAuthUsers();
    assert.deepEqual(
      users.map((user) => user.username),
      ["existing"],
    );
    assert.equal(await verifyCredentials("marvin", "super_marvin"), false);
  });

  it("rejects the wrong password and empty credentials", async () => {
    await useMemoryDb();
    assert.equal(await verifyCredentials("marvin", "wrong"), false);
    assert.equal(await verifyCredentials("", ""), false);
    assert.equal(await verifyCredentials("missing", "super_marvin"), false);
  });

  it("updates a password and invalidates the old one", async () => {
    await useMemoryDb();
    await loadAuthUsers();
    const updated = await updateUserPassword("marvin", "new-secret");
    assert.equal(updated.username, "marvin");
    assert.equal(await verifyCredentials("marvin", "super_marvin"), false);
    assert.equal(await verifyCredentials("marvin", "new-secret"), true);
  });

  it("rejects a missing user or empty password", async () => {
    await useMemoryDb();
    await assert.rejects(
      () => updateUserPassword("nobody", "x"),
      /user_not_found/,
    );
    await assert.rejects(
      () => updateUserPassword("marvin", ""),
      /password_empty/,
    );
  });

  it("creates admin and guest users", async () => {
    await useMemoryDb();
    await loadAuthUsers();

    const admin = await createUser("alice", "alice-pass", "admin");
    const guest = await createUser("bob", "bob-pass", "guest");

    assert.equal(admin.role, "admin");
    assert.equal(guest.role, "guest");
    assert.equal(await getUserRole("alice"), "admin");
    assert.equal(await getUserRole("bob"), "guest");
    assert.equal(await getUserRole("marvin"), "super_admin");
    assert.equal(await verifyCredentials("alice", "alice-pass"), true);
    assert.equal(await verifyCredentials("bob", "bob-pass"), true);

    const users = await loadAuthUsers();
    assert.deepEqual(
      users.map((user) => [user.username, user.role]),
      [
        ["alice", "admin"],
        ["bob", "guest"],
        ["marvin", "super_admin"],
      ],
    );
  });

  it("keeps the original role when updating a password", async () => {
    await useMemoryDb();
    await loadAuthUsers();
    await createUser("alice", "alice-pass", "admin");
    const updated = await updateUserPassword("alice", "next-pass");
    assert.equal(updated.role, "admin");
    assert.equal(await verifyCredentials("alice", "next-pass"), true);
  });

  it("rejects creating a super admin or a duplicate username", async () => {
    await useMemoryDb();
    await loadAuthUsers();
    await assert.rejects(
      () => createUser("eve", "eve-pass", "super_admin"),
      /role_not_creatable/,
    );
    await assert.rejects(
      () => createUser("marvin", "other-pass", "admin"),
      /user_already_exists/,
    );
    await assert.rejects(
      () => createUser("  ", "x", "guest"),
      /username_empty/,
    );
    await assert.rejects(
      () => createUser("carol", "", "guest"),
      /password_empty/,
    );
  });
});
