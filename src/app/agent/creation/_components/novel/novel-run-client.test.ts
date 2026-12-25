import assert from "node:assert/strict";
import { test } from "node:test";
import type { NovelRunStatus } from "@/lib/creation/novel-run-contract";
import { followNovelRun, type NovelRunRequest } from "./novel-run-client";

const request: NovelRunRequest = {
  roomId: "novel-room",
  runId: "a42f50e9-93e1-4d5b-bd24-a0de24a0c726",
  version: 1,
  task: "chapter",
  prompt: "续写",
};

const status = (value: NovelRunStatus["status"], text: string) =>
  Response.json({ status: value, text, incomplete: false, error: null });

test("returning to a known generation recovers its complete text without submitting another request", async () => {
  const received: string[] = [];
  const connection: boolean[] = [];
  let reads = 0;
  await followNovelRun(
    { request, createdAt: Date.now() },
    {
      resumed: true,
      signal: new AbortController().signal,
      onUpdate: (snapshot) => received.push(snapshot.text),
      onConnection: (retrying) => connection.push(retrying),
      delay: async () => {},
      fetcher: async (_url, init) => {
        assert.equal(init?.method, "GET");
        reads++;
        if (reads === 1) return status("running", "首段");
        if (reads === 2) throw new TypeError("Network error");
        return status("completed", "首段。尾段。");
      },
    },
  );
  assert.deepEqual(received, ["首段", "首段。尾段。"]);
  assert.deepEqual(connection, [false, true, false]);
});

test("lost submission responses are retried using the same run ID", async () => {
  const methods: Array<string | undefined> = [];
  let posts = 0;
  await followNovelRun(
    { request, createdAt: Date.now() },
    {
      resumed: true,
      signal: new AbortController().signal,
      onUpdate: (snapshot) => assert.equal(snapshot.text, "完成的正文"),
      onConnection: () => {},
      delay: async () => {},
      getFingerprint: async () => "visitor-test",
      fetcher: async (_url, init) => {
        methods.push(init?.method);
        if (init?.method === "POST") {
          assert.deepEqual(JSON.parse(String(init.body)), {
            ...request,
            fingerprint: "visitor-test",
          });
          if (++posts === 1) throw new TypeError("Lost acknowledgement");
          return new Response(null, { status: 202 });
        }
        return posts > 0
          ? status("completed", "完成的正文")
          : Response.json({ error: "任务不存在" }, { status: 404 });
      },
    },
  );
  assert.deepEqual(methods, ["GET", "POST", "POST", "GET"]);
});

test("an expired task never starts a new model request on recovery", async () => {
  await assert.rejects(
    followNovelRun(
      { request, createdAt: Date.now() - 24 * 60 * 60 * 1000 },
      {
        resumed: true,
        signal: new AbortController().signal,
        onUpdate: () => assert.fail("No task to restore"),
        onConnection: () => assert.fail("Expired task must not be retried"),
        fetcher: async (_url, init) => {
          assert.equal(init?.method, "GET");
          return Response.json({ error: "已过期" }, { status: 404 });
        },
      },
    ),
    /已过期/,
  );
});

test("followNovelRun reassembles incremental deltas with tail verification and allows POST when fingerprint fails", async () => {
  const received: string[] = [];
  const queries: Array<{ offset: string | null; tail: string | null }> = [];
  let postedBody: Record<string, unknown> | undefined;
  let reads = 0;
  await followNovelRun(
    { request, createdAt: Date.now() },
    {
      resumed: false,
      signal: new AbortController().signal,
      onUpdate: (snapshot) => received.push(snapshot.text),
      onConnection: () => {},
      delay: async () => {},
      getFingerprint: async () => {
        throw new Error("blocked");
      },
      fetcher: async (url, init) => {
        if (init?.method === "POST") {
          postedBody = JSON.parse(String(init.body));
          return new Response(null, { status: 202 });
        }
        const params = new URL(String(url), "http://localhost").searchParams;
        queries.push({
          offset: params.get("offset"),
          tail: params.get("tail"),
        });
        reads++;
        if (reads === 1) return status("running", "第一段");
        if (reads === 2) {
          return Response.json({
            status: "running",
            text: "",
            offset: 3,
            delta: "。第二段",
            incomplete: false,
            error: null,
          });
        }
        // Server falls back to full text if a prior step was replaced.
        return status("completed", "重写后的完整正文");
      },
    },
  );
  assert.equal(postedBody?.fingerprint, undefined);
  assert.deepEqual(queries, [
    { offset: null, tail: null },
    { offset: "3", tail: "第一段" },
    { offset: "7", tail: "第一段。第二段" },
  ]);
  assert.deepEqual(received, ["第一段", "第一段。第二段", "重写后的完整正文"]);
});
