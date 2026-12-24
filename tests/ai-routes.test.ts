import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createAiRouter, createGeminiProvider } from "../server/ai-routes.ts";
import type { AiProvider } from "../server/ai-routes.ts";

async function open(t: import("node:test").TestContext, provider: AiProvider | undefined, now = Date.now) {
  const app = express();
  app.use(express.json());
  app.use("/api/ai", createAiRouter(async token => {
    if (!/^user-[a-z0-9]+$/.test(token)) throw new Error("invalid");
    return { uid: token };
  }, provider, now));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/ai`;
  return (operation: string, body: unknown, token: string | null = "user-alice") =>
    fetch(base + "/" + operation, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
}

test("AI requires verified identity and refuses unbounded or caller-selected operations", async t => {
  const calls: unknown[] = [];
  const post = await open(t, async request => { calls.push(request); return "ok"; });
  assert.equal((await post("generate", { topic: "test" }, null)).status, 401);
  assert.equal((await post("generate", { topic: "test" }, "fake")).status, 401);
  assert.equal((await post("generate", { topic: "test", userId: "user-bob" })).status, 403);
  assert.equal((await post("anything", {})).status, 404);
  for (const body of [{ topic: "" }, { topic: 4 }, { topic: "a".repeat(1001) },
    { topic: "x", context: "a".repeat(4001) }, { topic: "x", model: "expensive" },
    { topic: "x", apiKey: "not-a-key" }, ["topic"]]) {
    assert.equal((await post("generate", body)).status, 400);
  }
  assert.equal((await post("analyze", { content: "a".repeat(12001) })).status, 400);
  assert.equal((await post("refine", { content: "x", instruction: "" })).status, 400);
  assert.deepEqual(calls, []);
  const result = await post("generate", { topic: " test ", context: "ctx" });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.deepEqual(await result.json(), { text: "ok" });
  assert.deepEqual(calls, [{ operation: "generate", topic: "test", context: "ctx" }]);
});

test("AI is disabled without explicit server configuration and never falls back to a browser key", async t => {
  assert.equal(createGeminiProvider("synthetic-not-a-key", false), undefined);
  assert.equal(createGeminiProvider("", true), undefined);
  assert.equal(createGeminiProvider(undefined, true), undefined);
  const post = await open(t, undefined);
  const response = await post("generate", { topic: "test" });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "AI is not enabled on this server." });
});

test("AI returns only validated result fields; provider errors stay generic", async t => {
  const post = await open(t, async request => {
    if (request.operation === "refine") {
      if (request.instruction === "fail") throw new Error("internal provider detail: synthetic-key");
      return "refined prompt";
    }
    if (request.operation === "generate") return "a".repeat(16001);
    if (request.content === "invalid") return JSON.stringify({ total: 101, clarity: 50, specificity: 50, structure: 50, feedback: "x" });
    return JSON.stringify({ total: 75, clarity: 80, specificity: 70, structure: 75, feedback: "good", internal: "discard" });
  });
  const analysis = await post("analyze", { content: "test" });
  assert.deepEqual(await analysis.json(), { total: 75, clarity: 80, specificity: 70, structure: 75, feedback: "good" });
  assert.deepEqual(await (await post("refine", { content: "x", instruction: "improve" })).json(), { text: "refined prompt" });
  for (const [op, body] of [["refine", { content: "x", instruction: "fail" }], ["generate", { topic: "x" }],
    ["analyze", { content: "invalid" }]] as const) {
    const r = await post(op, body);
    assert.equal(r.status, 502);
    assert.deepEqual(await r.json(), { error: "AI request failed. Try again later." });
  }
});

test("AI charges failed attempts and caps per-account and global daily quotas", async t => {
  let now = 86_400_000;
  let calls = 0;
  const post = await open(t, async () => { calls++; throw new Error("unavailable"); }, () => now);
  const send = (token: string) => post("generate", { topic: "test" }, token);
  for (let i = 0; i < 10; i++) assert.equal((await send("user-alice")).status, 502);
  assert.equal((await send("user-alice")).status, 429);
  for (let i = 0; i < 90; i++) assert.equal((await send(`user-${i}`)).status, 502);
  assert.equal((await send("user-bob")).status, 429);
  assert.equal(calls, 100);
  now += 86_400_000;
  assert.equal((await send("user-alice")).status, 502);
  assert.equal(calls, 101);
});

test("AI limits concurrent provider calls and releases slots after completion", async t => {
  const releases: Array<(value: string) => void> = [];
  let entered!: () => void;
  const ready = new Promise<void>(resolve => { entered = resolve; });
  const post = await open(t, () => new Promise(resolve => {
    releases.push(resolve);
    if (releases.length === 2) entered();
  }));
  const first = post("generate", { topic: "one" }, "user-alice");
  const second = post("generate", { topic: "two" }, "user-bob");
  await ready;
  try {
    assert.equal((await post("generate", { topic: "three" }, "user-clara")).status, 429);
  } finally {
    releases.splice(0).forEach(resolve => resolve("done"));
  }
  assert.deepEqual(await (await first).json(), { text: "done" });
  assert.deepEqual(await (await second).json(), { text: "done" });
  const next = post("generate", { topic: "new" });
  for (let i = 0; i < 100 && !releases.length; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(releases.length, 1);
  releases.shift()!("done");
  assert.equal((await next).status, 200);
});
