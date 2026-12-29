import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

test("actual production entrypoint denies unauthenticated and malformed-token vault requests with a connected model stub", async t => {
  const child = spawn(process.execPath, ["--import", "./tests/fixtures/connected-vault.mjs", "server.ts"], {
    cwd: new URL("../", import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: "production",
      MONGODB_URI: "mongodb://fixture.invalid/vault",
      GEMINI_API_KEY: "",
      PROMPTBANK_ENABLE_AI: "false",
      FIREBASE_AUTH_EMULATOR_HOST: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.setEncoding("utf8").on("data", text => { output += text; });
  child.stderr.setEncoding("utf8").on("data", text => { output += text; });
  const closed = once(child, "close");
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  });

  // Wait for this process's listen callback, not a response from any unrelated
  // process already bound to port 3000.
  for (let i = 0; i < 100 && !output.includes("Server running on http://localhost:3000"); i++) {
    assert.equal(child.exitCode, null, output);
    await delay(100);
  }
  assert.match(output, /Server running on http:\/\/localhost:3000/);
  const base = "http://127.0.0.1:3000";
  assert.deepEqual(await (await fetch(base + "/api/health", { signal: AbortSignal.timeout(3000) })).json(),
                   { status: "ok", db: "connected" });
  const id = "aaaaaaaaaaaaaaaaaaaaaaaa";
  const routes: [string, string, unknown?][] = [
    ["GET", "/prompts?userId=synthetic-other"], ["POST", "/prompts", {}],
    ["PUT", `/prompts/${id}`, {}], ["DELETE", `/prompts/${id}`],
    ["GET", "/collections"], ["POST", "/collections", {}],
    ["GET", "/favorites"], ["POST", "/favorites/toggle", { promptId: id }],
  ];
  for (const [method, path, body] of routes) {
    for (const authorization of [undefined, "Bearer invalid-token"]) {
      const headers = new Headers();
      if (authorization) headers.set("Authorization", authorization);
      if (body !== undefined) headers.set("Content-Type", "application/json");
      const response = await fetch(base + "/api" + path, {
        method, headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(3000),
      });
      assert.equal(response.status, 401, `${method} ${path} ${authorization ?? "missing"}`);
      assert.match(response.headers.get("content-type") ?? "", /application\/json/);
      const value = await response.json();
      assert.equal(typeof value.error, "string");
    }
  }
  assert.doesNotMatch(output, /UNEXPECTED_FIXTURE_MODEL_ACCESS/);
});
