import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@libsql/client";
import { Mastra } from "@mastra/core/mastra";
import { novelRequest } from "@/app/agent/creation/_components/novel/model";
import { creationAgents } from "~/mastra-server/agents/creation-agents";
import {
  rewriteInstructions,
  summaryInstructions,
  writerInstructions,
} from "~/mastra-server/agents/novel-instructions";
import { createMemoryPrisma } from "~/server/db/memory";
import { createNovelQuotaStore } from "~/server/db/novel-quota";
import { exampleCreation } from "./creation-templates";
import { CreationError, type CreationRoom } from "./model";
import { createNovelHandlers } from "./novel";
import { createNovelRunStore, novelRunTimeoutMs } from "./novel-run-store";

process.env.DEEPSEEK_API_KEY ||= "test-deepseek-key";

function room(): CreationRoom {
  const config = structuredClone(exampleCreation);
  config.characters[0].enabled = false;
  config.characters[0].model = "disabled/model";
  config.characters[1].enabled = true;
  config.characters[1].model = "deepseek/deepseek-chat";
  return {
    id: "novel-room",
    kind: "novel",
    ownerId: "alice",
    config,
    status: "active",
    version: 1,
    snapshots: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
type TestRun = ReturnType<typeof novelRequest> & {
  runId: string;
  version: number;
};
function runRequest(
  roomId: string,
  prompt: string,
  task?: TestRun["task"],
): TestRun {
  return {
    ...novelRequest(roomId, prompt, task),
    runId: crypto.randomUUID(),
    version: 1,
  };
}

function request(
  body: unknown,
  origin = "http://localhost",
  signal?: AbortSignal,
) {
  return new Request("http://localhost/api/novel", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", origin },
    body: JSON.stringify(body),
  });
}
function statusRequest({ roomId, runId }: TestRun, method = "GET") {
  return new Request(
    `http://localhost/api/novel?${new URLSearchParams({ roomId, runId })}`,
    {
      method,
      headers: { origin: "http://localhost" },
    },
  );
}

async function fixture(t: import("node:test").TestContext, now?: () => number) {
  const db = createClient({ url: ":memory:" });
  const quotaDb = await createMemoryPrisma();
  t.after(async () => {
    db.close();
    await quotaDb.close();
  });
  const runs = createNovelRunStore(() => db, now);
  const quota = createNovelQuotaStore(() => quotaDb.prisma);
  const jobs: Array<() => Promise<void>> = [];
  return {
    runs,
    quota,
    getRole: async () => "super_admin" as const,
    jobs,
    schedule: (work: () => Promise<void>) => jobs.push(work),
  };
}

const mastra = new Mastra({ agents: creationAgents });

test("novel tasks select the right agent and replay ordered conversation turns", async (t) => {
  const saved = room();
  const ctx = await fixture(t);
  const bodies: Array<{
    messages: Array<{ role: string; content: string }>;
    tool_choice?: unknown;
    tools?: Array<{
      function: { parameters: { properties: { skillId: { enum: string[] } } } };
    }>;
  }> = [];
  const sessions: Array<string | null> = [];
  const local = process.env.NODE_ENV === "development";
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, init?: RequestInit) => {
      if (local)
        assert.equal(
          String(url),
          `${process.env.GROUP_CHAT_BASE_URL || "http://127.0.0.1:3425/v1"}/chat/completions`,
        );
      else
        assert.match(
          String(url),
          /^https:\/\/api\.deepseek\.com\/.*chat\/completions/,
        );
      const headers = new Headers(init?.headers);
      assert.match(headers.get("authorization") ?? "", /^Bearer\s+/);
      sessions.push(headers.get("X-Magpie-Session"));
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, local ? "cursor/auto" : "deepseek-chat");
      bodies.push(body);
      const chunk = (delta: unknown, finish_reason: string | null = null) =>
        `data: ${JSON.stringify({ id: "test", created: 1, model: body.model, choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
      return new Response(
        `${chunk({ content: "小说正文" })}${chunk({}, "stop")}data: [DONE]\n\n`,
        {
          headers: { "Content-Type": "text/event-stream" },
        },
      );
    },
  );
  const handle = createNovelHandlers({
    getUser: async () => "alice",
    store: {
      get: async (ownerId, id) => {
        assert.equal(ownerId, saved.ownerId);
        assert.equal(id, saved.id);
        return saved;
      },
    },
    mastra,
    ...ctx,
  });
  const firstChapter = {
    title: "第一章",
    text: "已确认的正文",
    brief: "让船长登场",
  };
  const currentTask = { requirements: "收紧船长的对白" };
  const cases = [
    [
      "chapter",
      writerInstructions,
      {
        completedChapters: [firstChapter],
        skillCatalog: [{ id: "chapter-hook" }],
        task: currentTask,
      },
      firstChapter.text,
    ],
    [
      "summary",
      summaryInstructions,
      {
        archivedChapters: { throughChapter: 1, summary: "上一轮剧情档案" },
        completedChapters: [firstChapter],
        task: currentTask,
      },
      "上一轮剧情档案",
    ],
    [
      "rewrite",
      rewriteInstructions,
      {
        targetChapter: { text: "已保存正文" },
        previousRewrite: { requirements: "减少说明", text: "当前待确认草稿" },
        task: currentTask,
      },
      "当前待确认草稿",
    ],
    ["chapter", writerInstructions, { task: currentTask }, undefined],
  ] as const;
  for (const [task, instructions, prompt, priorText] of cases) {
    const run = runRequest(saved.id, JSON.stringify(prompt), task);
    const page = new AbortController();
    const response = await handle(
      request(
        {
          ...run,
          instructions: "untrusted override",
          model: "deepseek/deepseek-chat",
          activeTools: ["weatherTool"],
        },
        undefined,
        page.signal,
      ),
    );
    assert.equal(response.status, 202);
    page.abort();
    assert.deepEqual(await (await handle(statusRequest(run))).json(), {
      status: "running",
      text: "",
      incomplete: false,
      error: null,
      phase: "preparing",
    });
    assert.equal((await handle(request(run))).status, 202);
    assert.equal(ctx.jobs.length, 1);
    const job = ctx.jobs.shift();
    assert.ok(job);
    await job();
    assert.deepEqual(await (await handle(statusRequest(run))).json(), {
      status: "completed",
      text: "小说正文",
      incomplete: false,
      error: null,
    });
    const body = bodies.at(-1);
    const messages = body?.messages;
    assert.ok(messages);
    assert.equal(messages[0]?.content, instructions);
    assert.deepEqual(
      JSON.parse(messages.at(-1)?.content ?? "").task,
      currentTask,
    );
    const hasPrefix = "skillCatalog" in prompt || "targetChapter" in prompt;
    assert.deepEqual(
      messages.map(({ role }) => role),
      priorText
        ? hasPrefix
          ? ["system", "user", "assistant", "user", "assistant", "user"]
          : ["system", "user", "assistant", "user"]
        : ["system", "user"],
    );
    if (priorText) {
      const priorMessage = hasPrefix ? messages[4] : messages[2];
      assert.equal(priorMessage?.content, priorText);
      assert.ok(!messages.at(-1)?.content.includes(priorText));
      if ("targetChapter" in prompt) {
        assert.deepEqual(
          JSON.parse(messages[1]?.content ?? "").targetChapter,
          prompt.targetChapter,
        );
      }
    }
    if ("skillCatalog" in prompt) {
      assert.deepEqual(
        body?.tools?.[0]?.function.parameters.properties.skillId.enum,
        ["chapter-hook"],
      );
    } else {
      // DeepSeek 直连时无工具可不带 tool_choice；有工具时才显式 auto。
      assert.ok(
        body?.tool_choice === undefined || body?.tool_choice === "none",
      );
      assert.equal(body?.tools, undefined);
    }
  }
  if (local) {
    assert.match(sessions[0] ?? "", /^world-writer-/);
    assert.match(sessions[1] ?? "", /^world-archivist-/);
    assert.match(sessions[2] ?? "", /^world-editor-/);
    assert.equal(sessions[3], sessions[0]);
  } else {
    assert.ok(sessions.every((session) => session === null));
  }
});

test("novel endpoint rejects anonymous, cross-origin, invalid and inaccessible room requests before calling a model", async (t) => {
  const ctx = await fixture(t);
  let reads = 0;
  const store = {
    get: async () => {
      reads++;
      throw new CreationError("not_found", "房间不存在或无权访问", 404);
    },
  };
  const anonymous = createNovelHandlers({
    getUser: async () => null,
    store,
    mastra,
    ...ctx,
  });
  const handle = createNovelHandlers({
    getUser: async () => "bob",
    store,
    mastra,
    ...ctx,
  });
  const body = runRequest("novel-room", "上下文");
  assert.equal((await anonymous(request(body))).status, 401);
  assert.equal(
    (await handle(request(body, "https://other.example"))).status,
    403,
  );
  assert.equal(
    (await handle(request({ ...body, prompt: "x".repeat(150001) }))).status,
    400,
  );
  assert.equal((await handle(request({ ...body, task: "tools" }))).status, 400);
  assert.equal(reads, 0);
  assert.equal((await handle(request(body))).status, 404);
  assert.equal(reads, 1);
});

test("novel endpoint accepts only novel rooms that have not ended", async (t) => {
  const ctx = await fixture(t);
  const saved = room();
  const body = runRequest(saved.id, "上下文");
  const handle = createNovelHandlers({
    getUser: async () => "alice",
    store: { get: async () => saved },
    mastra,
    ...ctx,
  });
  (saved as { kind: string }).kind = "legacy";
  const nonNovel = await handle(request(body));
  assert.equal(nonNovel.status, 409);
  assert.match((await nonNovel.json()).error, /小说存档/);
  saved.kind = "novel";
  saved.status = "ended";
  const ended = await handle(request(body));
  assert.equal(ended.status, 409);
  assert.match((await ended.json()).error, /已结束/);
});

test("another request can resume a live run and cancellation keeps its last published text", async (t) => {
  const ctx = await fixture(t);
  const saved = room();
  const run = runRequest(saved.id, "续写");
  const started = Promise.withResolvers<AbortSignal>();
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      assert.ok(init.signal);
      started.resolve(init.signal);
      const data = {
        id: "writer",
        choices: [
          { index: 0, delta: { content: "首段" }, finish_reason: null },
        ],
      };
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`),
            );
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    },
  );
  const makeHandler = (ownerId: string) =>
    createNovelHandlers({
      getUser: async () => ownerId,
      store: {
        get: async (owner) => {
          if (owner !== saved.ownerId)
            throw new CreationError("not_found", "不存在", 404);
          return saved;
        },
      },
      mastra,
      ...ctx,
    });
  const initial = makeHandler("alice");
  const resumed = makeHandler("alice");
  const otherUser = makeHandler("bob");
  const tab = new AbortController();
  assert.equal(
    (await initial(request(run, undefined, tab.signal))).status,
    202,
  );
  const job = ctx.jobs[0]();
  const upstream = await started.promise;
  tab.abort();
  assert.equal(upstream.aborted, false);
  await t.waitFor(async () => {
    const progress = await (await resumed(statusRequest(run))).json();
    assert.equal(progress.status, "running");
    assert.equal(progress.text, "首段");
  });
  assert.equal((await otherUser(statusRequest(run))).status, 404);
  assert.equal((await otherUser(statusRequest(run, "DELETE"))).status, 404);
  const cancelled = await (await resumed(statusRequest(run, "DELETE"))).json();
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.text, "首段");
  await job;
  assert.equal(upstream.aborted, true);
  assert.deepEqual(await (await resumed(statusRequest(run))).json(), cancelled);
});

test("stop before acceptance prevents a late POST from starting the model and expired workers retain partial output", async (t) => {
  let time = 10;
  const ctx = await fixture(t, () => time);
  const saved = room();
  const handle = createNovelHandlers({
    getUser: async () => "alice",
    store: { get: async () => saved },
    mastra,
    ...ctx,
  });
  const run = runRequest(saved.id, "继续");
  await handle(statusRequest(run, "DELETE"));
  assert.equal((await handle(request(run))).status, 202);
  assert.equal(ctx.jobs.length, 0);
  const slow = runRequest(saved.id, "继续");
  await handle(request(slow));
  const key = [saved.ownerId, saved.id, slow.runId] as [string, string, string];
  await ctx.runs.write(key, {
    status: "running",
    text: "可保留的正文",
    incomplete: false,
    error: null,
  });
  time += novelRunTimeoutMs + 10_001;
  const status = await (await handle(statusRequest(slow))).json();
  assert.equal(status.status, "failed");
  assert.equal(status.text, "可保留的正文");
});

test("guest novel runs require fingerprint and enforce daily character quota", async (t) => {
  const ctx = await fixture(t);
  const saved = room();
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      const chunk = (delta: unknown, finish_reason: string | null = null) =>
        `data: ${JSON.stringify({ id: "test", created: 1, model: body.model, choices: [{ index: 0, delta, finish_reason }] })}

`;
      return new Response(
        `${chunk({ content: "输出正文" })}${chunk({}, "stop")}data: [DONE]

`,
        { headers: { "Content-Type": "text/event-stream" } },
      );
    },
  );
  const handle = createNovelHandlers({
    ...ctx,
    getUser: async () => "alice",
    getRole: async () => "guest",
    store: { get: async () => saved },
    mastra,
  });
  const missing = runRequest(saved.id, "上下文");
  const denied = await handle(request(missing));
  assert.equal(denied.status, 400);
  assert.match((await denied.json()).error, /浏览器标识/);

  const first = runRequest(saved.id, "x".repeat(9_996));
  assert.equal(
    (await handle(request({ ...first, fingerprint: "fp-test-guest-1" })))
      .status,
    202,
  );
  await ctx.jobs.shift()?.();
  const usage = await ctx.quota.readUsage("fp-test-guest-1");
  assert.equal(usage.used, 9_996 + "输出正文".length);

  const blocked = runRequest(saved.id, "再来一次");
  const over = await handle(
    request({ ...blocked, fingerprint: "fp-test-guest-1" }),
  );
  assert.equal(over.status, 429);
  assert.match((await over.json()).error, /今日创作额度/);
});

test("GET /api/novel supports incremental offset deltas with tail verification and falls back on mismatch", async (t) => {
  const ctx = await fixture(t);
  const saved = room();
  const handle = createNovelHandlers({
    getUser: async () => "alice",
    store: { get: async () => saved },
    mastra,
    ...ctx,
  });
  const run = runRequest(saved.id, "续写");
  assert.equal((await handle(request(run))).status, 202);
  const key = [saved.ownerId, saved.id, run.runId] as [string, string, string];
  await ctx.runs.write(key, {
    status: "running",
    text: "第一段。第二段。",
    incomplete: false,
    error: null,
    phase: "writing",
  });
  const deltaResp = await handle(
    new Request(
      `http://localhost/api/novel?${new URLSearchParams({
        roomId: run.roomId,
        runId: run.runId,
        offset: "4",
        tail: "第一段。",
      })}`,
      { headers: { origin: "http://localhost" } },
    ),
  );
  assert.deepEqual(await deltaResp.json(), {
    status: "running",
    text: "",
    offset: 4,
    delta: "第二段。",
    incomplete: false,
    error: null,
    phase: "writing",
  });
  // Simulates step 1 tool narration cleared and replaced by longer step 2 prose:
  // client sends offset=4 with old tail, server detects tail mismatch and returns full text.
  const mismatchResp = await handle(
    new Request(
      `http://localhost/api/novel?${new URLSearchParams({
        roomId: run.roomId,
        runId: run.runId,
        offset: "4",
        tail: "先查技法",
      })}`,
      { headers: { origin: "http://localhost" } },
    ),
  );
  assert.deepEqual(await mismatchResp.json(), {
    status: "running",
    text: "第一段。第二段。",
    incomplete: false,
    error: null,
    phase: "writing",
  });
  const fallbackResp = await handle(
    new Request(
      `http://localhost/api/novel?${new URLSearchParams({
        roomId: run.roomId,
        runId: run.runId,
        offset: "999",
        tail: "第一段。",
      })}`,
      { headers: { origin: "http://localhost" } },
    ),
  );
  assert.deepEqual(await fallbackResp.json(), {
    status: "running",
    text: "第一段。第二段。",
    incomplete: false,
    error: null,
    phase: "writing",
  });
});
