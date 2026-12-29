import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import { createVaultRouter } from "../server/vault-routes.ts";
import { PromptModel } from "../models/Prompt.ts";
import { CollectionModel } from "../models/Collection.ts";
import { FavoriteModel } from "../models/Favorite.ts";

const own = "000000000000000000000001";
const other = "000000000000000000000002";
const publicId = "000000000000000000000003";
const uid = "fixture-user";
const visibility = { $or: [{ userId: uid }, { isPublic: true }] };
const verify = async (token: string) => {
  if (token !== "fixture-token") throw new Error("synthetic invalid");
  return { uid };
};

async function fixture(t: TestContext, connected = true) {
  const app = express();
  app.use(express.json());
  app.use("/api", createVaultRouter(verify, () => connected));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve())));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  return (path: string, method = "GET", body?: unknown, token = "fixture-token") =>
    fetch(base + path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
}

test("all vault routes require verified identity and reject caller-supplied user mismatch", async t => {
  let databaseCalls = 0;
  for (const [model, methods] of [
    [PromptModel, ["find", "findOneAndUpdate", "findOneAndDelete", "exists"]],
    [CollectionModel, ["find", "exists"]],
    [FavoriteModel, ["find", "deleteMany", "findOne", "deleteOne"]],
  ] as const) {
    for (const method of methods) t.mock.method(model as any, method, () => {
      databaseCalls++;
      throw new Error("should never access model");
    });
  }
  t.mock.method(PromptModel.prototype, "save", async () => { databaseCalls++; });
  t.mock.method(CollectionModel.prototype, "save", async () => { databaseCalls++; });
  t.mock.method(FavoriteModel.prototype, "save", async () => { databaseCalls++; });
  const request = await fixture(t);
  const routes: [string, string, unknown][] = [
    ["/prompts", "GET", undefined], ["/prompts", "POST", {}],
    [`/prompts/${own}`, "PUT", {}], [`/prompts/${own}`, "DELETE", undefined],
    ["/collections", "GET", undefined], ["/collections", "POST", {}],
    ["/favorites", "GET", undefined], ["/favorites/toggle", "POST", { promptId: own }],
  ];
  for (const [path, method, body] of routes) {
    assert.equal((await request(path, method, body, "")).status, 401, path);
    assert.equal((await request(path, method, body, "invalid-token")).status, 401, path);
    assert.equal((await request(path + "?userId=other-user", method, body)).status, 403, path);
  }
  assert.equal((await request("/prompts?userId[\$ne]=other")).status, 403);
  assert.equal((await request("/prompts", "POST", { userId: { $ne: "" } })).status, 403);
  assert.equal(databaseCalls, 0);
  const disconnected = await fixture(t, false);
  assert.equal((await disconnected("/prompts", "GET", undefined, "")).status, 503);
});

test("verified identity scopes reads, creations, mutations and collection references", async t => {
  const request = await fixture(t);
  const promptQueries: unknown[] = [];
  t.mock.method(PromptModel, "find", (filter: unknown) => {
    promptQueries.push(filter);
    return { sort: async () => [{ _id: own, userId: uid }] };
  });
  t.mock.method(CollectionModel, "find", (filter: unknown) => {
    assert.deepEqual(filter, { userId: uid });
    return { sort: async () => [{ _id: own, userId: uid }] };
  });
  t.mock.method(CollectionModel, "exists", async (filter: unknown) => {
    assert.deepEqual(filter, { _id: other, userId: uid });
    return null;
  });
  t.mock.method(PromptModel.prototype, "save", async function (this: any) { return this; });
  t.mock.method(CollectionModel.prototype, "save", async function (this: any) { return this; });
  t.mock.method(PromptModel, "findOneAndUpdate", async (filter: any, update: any, options: any) => {
    assert.equal(filter.userId, uid);
    assert.deepEqual(Object.keys(update), ["$set"]);
    assert.equal(update.$set.title, "updated");
    assert.equal(update.$set.userId, undefined);
    assert.equal(update.$set.createdAt, undefined);
    assert.equal(update.$set.$unset, undefined);
    assert.equal(options.runValidators, true);
    return filter._id === own ? { _id: own, userId: uid, title: "updated" } : null;
  });
  t.mock.method(PromptModel, "findOneAndDelete", async (filter: any) => {
    assert.equal(filter.userId, uid);
    return filter._id === own ? { _id: own } : null;
  });
  let deletedFavorites = 0;
  t.mock.method(FavoriteModel, "deleteMany", async (filter: unknown) => {
    assert.deepEqual(filter, { promptId: own });
    deletedFavorites++;
    return { deletedCount: 1 };
  });
  assert.equal((await request("/prompts")).status, 200);
  assert.deepEqual(promptQueries, [{ userId: uid }]);
  assert.equal((await request("/collections?userId=fixture-user")).status, 200);
  const payload = { title: "synthetic", content: "test", category: "coding", userId: uid, createdAt: "2000-01-01" };
  const saved = await (await request("/prompts", "POST", payload)).json();
  assert.equal(saved.userId, uid);
  assert.notEqual(saved.createdAt, "2000-01-01T00:00:00.000Z");
  const collection = await (await request("/collections", "POST", { name: "fixture", userId: uid })).json();
  assert.equal(collection.userId, uid);
  assert.equal((await request("/prompts", "POST", { ...payload, collectionId: other })).status, 400);
  const update = { title: "updated", userId: uid, $unset: { userId: 1 }, createdAt: "2000-01-01" };
  assert.equal((await request(`/prompts/${other}`, "PUT", update)).status, 404);
  assert.equal((await request(`/prompts/${own}`, "PUT", update)).status, 200);
  assert.equal((await request(`/prompts/${other}`, "DELETE")).status, 404);
  assert.equal(deletedFavorites, 0);
  assert.equal((await request(`/prompts/${own}`, "DELETE")).status, 200);
  assert.equal(deletedFavorites, 1);
});

test("favorites cannot fetch or toggle another account's private prompts", async t => {
  const request = await fixture(t);
  t.mock.method(FavoriteModel, "find", (filter: unknown) => {
    assert.deepEqual(filter, { userId: uid });
    return { populate: async (options: unknown) => {
      assert.deepEqual(options, { path: "promptId", match: visibility });
      return [{ promptId: { _id: own } }, { promptId: null }, { promptId: { _id: publicId } }];
    } };
  });
  t.mock.method(PromptModel, "exists", async (filter: any) => {
    assert.deepEqual(filter, { _id: filter._id, ...visibility });
    return filter._id === own || filter._id === publicId ? { _id: filter._id } : null;
  });
  let calls = 0;
  t.mock.method(FavoriteModel, "findOne", async (filter: any) => {
    calls++;
    assert.equal(filter.userId, uid);
    return filter.promptId === own ? { _id: own } : null;
  });
  t.mock.method(FavoriteModel, "deleteOne", async (filter: unknown) => {
    assert.deepEqual(filter, { userId: uid, promptId: own });
    return { deletedCount: 1 };
  });
  t.mock.method(FavoriteModel.prototype, "save", async function(this: any) {
    assert.equal(this.userId, uid);
    assert.equal(String(this.promptId), publicId);
    return this;
  });
  assert.deepEqual(await (await request("/favorites")).json(), [{ _id: own }, { _id: publicId }]);
  assert.equal((await request("/favorites/toggle", "POST", { promptId: other })).status, 404);
  assert.equal(calls, 0);
  assert.deepEqual(await (await request("/favorites/toggle", "POST", { promptId: own })).json(), { favorited: false });
  assert.deepEqual(await (await request("/favorites/toggle", "POST", { promptId: publicId })).json(), { favorited: true });
  assert.equal(calls, 2);
});
