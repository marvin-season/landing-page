import assert from "node:assert/strict";
import { test } from "node:test";
import { createPrismaClient } from "~/server/db/client";
import { createMemoryPrisma } from "~/server/db/memory";
import {
  createNovelQuotaStore,
  NovelQuotaError,
} from "~/server/db/novel-quota";
import { novelDailyCharLimit } from "./limits";

test("novel quota reserves input and rejects over-limit prompts", async (t) => {
  const db = await createMemoryPrisma();
  t.after(() => db.close());
  const quota = createNovelQuotaStore(() => db.prisma);
  const day = new Date("2026-03-27T12:00:00.000Z");

  const first = await quota.reserveInput("fp-guest-1", 4_000, day);
  assert.equal(first.used, 4_000);
  assert.equal(first.limit, novelDailyCharLimit);

  await assert.rejects(
    () => quota.reserveInput("fp-guest-1", 6_001, day),
    (error: unknown) =>
      error instanceof NovelQuotaError && error.status === 429,
  );

  const still = await quota.readUsage("fp-guest-1", "2026-03-27");
  assert.equal(still.used, 4_000);

  const afterOutput = await quota.addOutput("fp-guest-1", 1_500, day);
  assert.equal(afterOutput.used, 5_500);
});

test("novel quota keeps concurrent reserves from separate connections", async (t) => {
  const db = await createMemoryPrisma();
  const other = createPrismaClient(db.url);
  t.after(async () => {
    await other.$disconnect();
    await db.close();
  });
  const day = new Date("2026-03-27T12:00:00.000Z");
  const left = createNovelQuotaStore(() => db.prisma);
  const right = createNovelQuotaStore(() => other);

  const summed = await Promise.all([
    left.reserveInput("fp-race-sum", 4_000, day),
    right.reserveInput("fp-race-sum", 4_000, day),
  ]);
  assert.equal(Math.max(...summed.map((item) => item.used)), 8_000);
  assert.equal((await left.readUsage("fp-race-sum", "2026-03-27")).used, 8_000);

  const settled = await Promise.allSettled([
    left.reserveInput("fp-race-cap", 6_000, day),
    right.reserveInput("fp-race-cap", 6_000, day),
  ]);
  assert.equal(settled.filter((item) => item.status === "fulfilled").length, 1);
  const rejected = settled.find((item) => item.status === "rejected");
  assert.ok(rejected?.status === "rejected");
  assert.ok(rejected.reason instanceof NovelQuotaError);
  assert.equal((await left.readUsage("fp-race-cap", "2026-03-27")).used, 6_000);
});

test("novel quota resets on the next UTC day", async (t) => {
  const db = await createMemoryPrisma();
  t.after(() => db.close());
  const quota = createNovelQuotaStore(() => db.prisma);

  await quota.reserveInput(
    "fp-guest-2",
    novelDailyCharLimit,
    new Date("2026-03-27T23:00:00.000Z"),
  );
  const nextDay = await quota.reserveInput(
    "fp-guest-2",
    100,
    new Date("2026-03-28T00:00:00.000Z"),
  );
  assert.equal(nextDay.day, "2026-03-28");
  assert.equal(nextDay.used, 100);
});
