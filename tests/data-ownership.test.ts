import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createDataRouter } from "../server/data-routes.ts";
import { PromptModel } from "../models/Prompt.ts";
import { CollectionModel } from "../models/Collection.ts";
import { FavoriteModel } from "../models/Favorite.ts";

const alice = "user-alice";
const bob = "user-bob";
const own = "aaaaaaaaaaaaaaaaaaaaaaaa";
const foreign = "bbbbbbbbbbbbbbbbbbbbbbbb";

test("MongoDB API derives identity from verified token and scopes every operation", async t => {
  const queries: Array<{ op: string; filter: any; fields?: any }> = [];
  const record = (op: string, filter: any, fields?: any) => queries.push({ op, filter, fields });
  // Stub the model boundary, not the actual router or its identity middleware.
  t.mock.method(PromptModel, "find", (filter: any) => {
    record("prompt-list", filter);
    return { sort: async () => [{ _id: own, userId: alice }] };
  });
  t.mock.method(PromptModel, "create", async (fields: any) => {
    record("prompt-create", fields);
    return { _id: own, ...fields };
  });
  t.mock.method(PromptModel, "findOneAndUpdate", async (filter: any, fields: any, options: any) => {
    record("prompt-update", filter, fields);
    assert.equal(options.runValidators, true);
    return filter._id === own && filter.userId === alice ? { _id: own } : null;
  });
  t.mock.method(PromptModel, "findOneAndDelete", async (filter: any) => {
    record("prompt-delete", filter);
    return filter._id === own && filter.userId === alice ? { _id: own } : null;
  });
  t.mock.method(PromptModel, "exists", async (filter: any) => {
    record("prompt-visible", filter);
    return filter._id === own ? { _id: own } : null;
  });
  t.mock.method(CollectionModel, "find", (filter: any) => {
    record("collection-list", filter);
    return { sort: async () => [] };
  });
  t.mock.method(CollectionModel, "exists", async (filter: any) => {
    record("collection-owner", filter);
    return null;
  });
  t.mock.method(CollectionModel, "create", async (fields: any) => {
    record("collection-create", fields);
    return fields;
  });
  t.mock.method(FavoriteModel, "find", (filter: any) => {
    record("favorite-list", filter);
    return { populate: async (options: any) => {
      record("favorite-populate", options);
      return [{ promptId: { _id: own } }, { promptId: null }];
    } };
  });
  t.mock.method(FavoriteModel, "findOne", async (filter: any) => {
    record("favorite-find", filter);
    return null;
  });
  t.mock.method(FavoriteModel, "create", async (filter: any) => {
    record("favorite-create", filter);
    return filter;
  });
  t.mock.method(FavoriteModel, "deleteMany", async (filter: any) => {
    record("favorite-cleanup", filter);
    return {};
  });

  const app = express();
  app.use(express.json());
  app.use("/api", createDataRouter(async token => {
    if (token !== "alice-token") throw new Error("expired or forged token");
    return { uid: alice };
  }));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())));
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  async function request(path: string, method = "GET", body?: any, token: string | null = "alice-token") {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  }

  await t.test("missing/invalid bearer and forged owner never reach models", async () => {
    assert.equal((await request("/prompts", "GET", undefined, null)).status, 401);
    assert.equal((await request("/collections", "GET", undefined, "bad-token")).status, 401);
    assert.equal((await request(`/prompts?userId=${bob}`)).status, 403);
    assert.equal((await request("/prompts?userId[$ne]=x")).status, 403);
    assert.equal((await request("/prompts", "POST", { userId: bob })).status, 403);
    assert.equal((await request("/favorites/toggle", "POST", { userId: bob, promptId: own })).status, 403);
    assert.deepEqual(queries, []);
  });

  await t.test("list and create only use verified UID and allowed fields", async () => {
    assert.equal((await request("/prompts")).status, 200);
    assert.deepEqual(queries.pop(), { op: "prompt-list", filter: { userId: alice }, fields: undefined });
    assert.equal((await request("/collections")).status, 200);
    assert.deepEqual(queries.pop()?.filter, { userId: alice });
    assert.equal((await request("/prompts", "POST", { title: "safe", _id: foreign, createdAt: "old", $set: { userId: bob } })).status, 200);
    assert.deepEqual(queries.pop()?.filter, { title: "safe", userId: alice });
    assert.equal((await request("/collections", "POST", { name: "mine", _id: foreign, createdAt: "old" })).status, 200);
    assert.deepEqual(queries.pop()?.filter, { name: "mine", userId: alice });
  });

  await t.test("update and delete restrict ID plus owner and do not clean foreign favorites", async () => {
    assert.equal((await request(`/prompts/${foreign}`, "PUT", { title: "changed" })).status, 404);
    assert.deepEqual(queries.pop()?.filter, { _id: foreign, userId: alice });
    assert.equal((await request(`/prompts/${foreign}`, "DELETE")).status, 404);
    assert.deepEqual(queries.pop()?.filter, { _id: foreign, userId: alice });
    assert.equal(queries.length, 0);
    assert.equal((await request(`/prompts/${own}`, "PUT", { title: "changed", _id: foreign, createdAt: "old", $unset: { userId: 1 } })).status, 200);
    const update = queries.pop();
    assert.deepEqual(update?.filter, { _id: own, userId: alice });
    assert.deepEqual(Object.keys(update?.fields.$set).sort(), ["title", "updatedAt"]);
    assert.equal((await request(`/prompts/${own}`, "DELETE")).status, 200);
    assert.deepEqual(queries.pop()?.filter, { promptId: own });
    assert.deepEqual(queries.pop()?.filter, { _id: own, userId: alice });
  });

  await t.test("foreign collection is refused and favorite visibility is checked", async () => {
    assert.equal((await request("/prompts", "POST", { title: "x", collectionId: foreign })).status, 400);
    assert.deepEqual(queries.pop()?.filter, { _id: foreign, userId: alice });
    const list = await request("/favorites");
    assert.deepEqual(await list.json(), [{ _id: own }]);
    assert.deepEqual(queries.pop()?.filter, { path: "promptId", match: { $or: [{ userId: alice }, { isPublic: true }] } });
    assert.deepEqual(queries.pop()?.filter, { userId: alice });
    assert.equal((await request("/favorites/toggle", "POST", { promptId: foreign })).status, 404);
    assert.deepEqual(queries.pop()?.filter, { _id: foreign, $or: [{ userId: alice }, { isPublic: true }] });
    assert.deepEqual(queries.pop()?.filter, { userId: alice, promptId: foreign });
    assert.equal((await request("/favorites/toggle", "POST", { promptId: own })).status, 200);
    assert.deepEqual(queries.pop()?.filter, { userId: alice, promptId: own });
    assert.deepEqual(queries.pop()?.filter, { _id: own, $or: [{ userId: alice }, { isPublic: true }] });
  });
});
