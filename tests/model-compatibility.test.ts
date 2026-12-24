import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";
import { PromptModel } from "../models/Prompt.ts";
import { CollectionModel } from "../models/Collection.ts";
import { FavoriteModel } from "../models/Favorite.ts";

test("actual Mongoose models validate prompt and collection data without a database", async () => {
  const userId = "synthetic-user";
  const collection = new CollectionModel({ userId, name: "Local test" });
  await collection.validate();
  const prompt = new PromptModel({
    userId, title: "Example", content: "Example content", category: "General",
    collectionId: collection.id, tags: ["test"],
  });
  await prompt.validate();
  assert.equal(prompt.userId, userId);
  assert.equal(prompt.isPublic, false);
  assert.equal(prompt.collectionId, collection.id);
  assert.ok(prompt.createdAt instanceof Date);
  assert.ok(prompt.updatedAt instanceof Date);
  await assert.rejects(new PromptModel({ title: "Incomplete" }).validate(), mongoose.Error.ValidationError);
  await assert.rejects(new CollectionModel({ name: "Incomplete" }).validate(), mongoose.Error.ValidationError);
});

test("actual Favorite model casts ObjectIds and rejects invalid references", async () => {
  const promptId = new mongoose.Types.ObjectId().toHexString();
  const favorite = new FavoriteModel({ userId: "synthetic-user", promptId });
  await favorite.validate();
  assert.ok(favorite.promptId instanceof mongoose.Types.ObjectId);
  assert.equal(favorite.promptId.toHexString(), promptId);
  await assert.rejects(
    new FavoriteModel({ userId: "synthetic-user", promptId: "not-an-id" }).validate(),
    mongoose.Error.ValidationError,
  );
});
