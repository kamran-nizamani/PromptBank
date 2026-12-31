import assert from "node:assert/strict";
import { test } from "node:test";
import { auth } from "../src/lib/firebase.ts";
import { dbService } from "../src/services/dbService.ts";
import { generateAIPrompt } from "../src/services/aiService.ts";

function fakeUser(uid: string) {
  return { uid, getIdToken: async () => "synthetic-token-" + uid };
}

function setUser(user: ReturnType<typeof fakeUser> | null) {
  assert.equal(Reflect.set(auth, "currentUser", user), true);
}

test("private JSON is not returned after an account change during body consumption", async t => {
  await auth.authStateReady();
  const original = auth.currentUser;
  t.after(() => Reflect.set(auth, "currentUser", original));
  const alice = fakeUser("alice");
  for (const [name, request, json] of [
    ["vault list", () => dbService.getPrompts("alice"), '[{"_id":"1","content":"private fixture"}]'],
    ["AI result", () => generateAIPrompt("synthetic"), '{"text":"private fixture"}'],
  ] as const) {
    await t.test(name, async sub => {
      setUser(alice);
      let started!: () => void;
      let release!: () => void;
      const reading = new Promise<void>(resolve => { started = resolve; });
      const gate = new Promise<void>(resolve => { release = resolve; });
      const response = new Response(new ReadableStream({
        async pull(controller) {
          started();
          await gate;
          controller.enqueue(new TextEncoder().encode(json));
          controller.close();
        },
      }));
      // Observe the actual body parser starting, not just the arrival of headers.
      const parse = response.json.bind(response);
      let parsing!: () => void;
      const parsingStarted = new Promise<void>(resolve => { parsing = resolve; });
      sub.mock.method(response, "json", () => { parsing(); return parse(); });
      sub.mock.method(globalThis, "fetch", async (_url, options) => {
        assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer synthetic-token-alice");
        return response;
      });
      const pending = request();
      await Promise.all([reading, parsingStarted]);
      setUser(fakeUser("bob"));
      release();
      await assert.rejects(pending, /Account changed/);
    });
  }
});

test("same-UID replacement session cannot consume an earlier request", async t => {
  await auth.authStateReady();
  const original = auth.currentUser;
  t.after(() => Reflect.set(auth, "currentUser", original));
  setUser(fakeUser("alice"));
  t.mock.method(globalThis, "fetch", async () => {
    setUser(fakeUser("alice"));
    return Response.json({ text: "old session result" });
  });
  await assert.rejects(generateAIPrompt("synthetic"), /Account changed/);
});

test("unchanged sessions retain normal JSON and status errors", async t => {
  await auth.authStateReady();
  const original = auth.currentUser;
  t.after(() => Reflect.set(auth, "currentUser", original));
  setUser(fakeUser("alice"));
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer synthetic-token-alice");
    if (String(url).startsWith("/api/prompts")) return Response.json([{ _id: "1", title: "valid" }]);
    return Response.json({ error: "disabled" }, { status: 503 });
  });
  assert.deepEqual(await dbService.getPrompts("alice"), [{ _id: "1", id: "1", title: "valid" }]);
  await assert.rejects(generateAIPrompt("synthetic"), /AI is not enabled/);
  setUser(null);
  await assert.rejects(dbService.getPrompts("alice"), /Sign in/);
});

test("a session change while waiting for the token prevents dispatch", async t => {
  await auth.authStateReady();
  const original = auth.currentUser;
  t.after(() => Reflect.set(auth, "currentUser", original));
  setUser({
    uid: "alice",
    async getIdToken() {
      setUser(null);
      return "synthetic-token-alice";
    },
  });
  const dispatch = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  await assert.rejects(dbService.getPrompts("alice"), /Account changed/);
  assert.equal(dispatch.mock.callCount(), 0);
});

test("a completed write response is discarded after sign-out without automatic retry", async t => {
  await auth.authStateReady();
  const original = auth.currentUser;
  t.after(() => Reflect.set(auth, "currentUser", original));
  setUser(fakeUser("alice"));
  const response = Response.json({ success: true });
  const parse = response.json.bind(response);
  t.mock.method(response, "json", async () => {
    const value = await parse();
    setUser(null);
    return value;
  });
  const dispatch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "/api/prompts/1");
    assert.equal(options?.method, "DELETE");
    return response;
  });
  await assert.rejects(dbService.deletePrompt("1"), /Account changed/);
  assert.equal(dispatch.mock.callCount(), 1);
});
