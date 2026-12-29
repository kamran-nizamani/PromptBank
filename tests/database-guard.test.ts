import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { requireDatabase } from "../server/database-guard";

test("database routes fail fast while disconnected and recover after reconnecting", async (t) => {
  let connected = false;
  let calls = 0;
  const app = express();
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use(
    ["/api/prompts", "/api/collections", "/api/favorites"],
    requireDatabase(() => connected),
  );
  app.all("/api/*", (_req, res) => {
    calls++;
    res.json({ ok: true });
  });

  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  for (const [method, path] of [
    ["GET", "/api/prompts"],
    ["POST", "/api/collections"],
    ["DELETE", "/api/prompts/example"],
    ["POST", "/api/favorites/toggle"],
  ]) {
    const response = await fetch(base + path, { method });
    assert.equal(response.status, 503, path);
    assert.equal((await response.json()).error, "Database unavailable. Check MongoDB configuration.");
  }
  assert.equal(calls, 0);
  assert.equal((await fetch(base + "/api/health")).status, 200);

  connected = true;
  assert.equal((await fetch(base + "/api/prompts")).status, 200);
  assert.equal(calls, 1);
});
