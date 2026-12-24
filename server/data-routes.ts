import express from "express";
import mongoose from "mongoose";
import { PromptModel } from "../models/Prompt.ts";
import { CollectionModel } from "../models/Collection.ts";
import { FavoriteModel } from "../models/Favorite.ts";
import { requireIdentity } from "./identity.ts";
import type { VerifyIdentity } from "./identity.ts";

const promptFields = ["title", "content", "category", "tags", "isPublic", "collectionId", "aiScore"] as const;
const collectionFields = ["name", "color"] as const;
function pick(body: unknown, fields: readonly string[]): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) return {};
  return Object.fromEntries(fields
    .filter(field => Object.hasOwn(body, field))
    .map(field => [field, (body as Record<string, unknown>)[field]]));
}

function validId(id: unknown): id is string {
  return typeof id === "string" && mongoose.isObjectIdOrHexString(id);
}

export function createDataRouter(verify: VerifyIdentity) {
  const router = express.Router();
  router.use(["/prompts", "/collections", "/favorites"], requireIdentity(verify));

  async function ownsCollection(collectionId: unknown, userId: string) {
    return collectionId === undefined || collectionId === null || collectionId === "" ||
      (validId(collectionId) && Boolean(await CollectionModel.exists({ _id: collectionId, userId })));
  }

  // Never return database exception details to a browser.
  function databaseError(res: express.Response, error: unknown) {
    if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
      return res.status(400).json({ error: "Invalid request fields." });
    }
    return res.status(500).json({ error: "Database request failed." });
  }

  router.get("/prompts", async (_req, res) => {
    try {
      res.json(await PromptModel.find({ userId: res.locals.userId }).sort({ createdAt: -1 }));
    } catch (error) { databaseError(res, error); }
  });

  router.post("/prompts", async (req, res) => {
    try {
      const userId = res.locals.userId as string;
      const fields = pick(req.body, promptFields);
      if (!await ownsCollection(fields.collectionId, userId)) {
        return res.status(400).json({ error: "Collection unavailable." });
      }
      res.json(await PromptModel.create({ ...fields, userId }));
    } catch (error) { databaseError(res, error); }
  });

  router.put("/prompts/:id", async (req, res) => {
    try {
      const userId = res.locals.userId as string;
      if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid prompt ID." });
      const fields = pick(req.body, promptFields);
      if (!await ownsCollection(fields.collectionId, userId)) {
        return res.status(400).json({ error: "Collection unavailable." });
      }
      const prompt = await PromptModel.findOneAndUpdate(
        { _id: req.params.id, userId },
        { $set: { ...fields, updatedAt: new Date() } },
        { new: true, runValidators: true },
      );
      if (!prompt) return res.status(404).json({ error: "Prompt not found." });
      res.json(prompt);
    } catch (error) { databaseError(res, error); }
  });

  router.delete("/prompts/:id", async (req, res) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid prompt ID." });
      const prompt = await PromptModel.findOneAndDelete({ _id: req.params.id, userId: res.locals.userId });
      if (!prompt) return res.status(404).json({ error: "Prompt not found." });
      await FavoriteModel.deleteMany({ promptId: req.params.id });
      res.json({ success: true });
    } catch (error) { databaseError(res, error); }
  });

  router.get("/collections", async (_req, res) => {
    try {
      res.json(await CollectionModel.find({ userId: res.locals.userId }).sort({ createdAt: -1 }));
    } catch (error) { databaseError(res, error); }
  });

  router.post("/collections", async (req, res) => {
    try {
      res.json(await CollectionModel.create({ ...pick(req.body, collectionFields), userId: res.locals.userId }));
    } catch (error) { databaseError(res, error); }
  });

  router.get("/favorites", async (_req, res) => {
    try {
      const userId = res.locals.userId as string;
      const favorites = await FavoriteModel.find({ userId }).populate({
        path: "promptId", match: { $or: [{ userId }, { isPublic: true }] },
      });
      res.json(favorites.filter(f => f.promptId).map(f => f.promptId));
    } catch (error) { databaseError(res, error); }
  });

  router.post("/favorites/toggle", async (req, res) => {
    try {
      const userId = res.locals.userId as string;
      const promptId = req.body?.promptId;
      if (!validId(promptId)) return res.status(400).json({ error: "Invalid prompt ID." });
      const filter = { userId, promptId };
      const existing = await FavoriteModel.findOne(filter);
      if (existing) {
        // Removing an existing favorite never reveals the underlying prompt.
        await FavoriteModel.deleteOne(filter);
        return res.json({ favorited: false });
      }
      if (!await PromptModel.exists({ _id: promptId, $or: [{ userId }, { isPublic: true }] })) {
        return res.status(404).json({ error: "Prompt not found." });
      }
      await FavoriteModel.create(filter);
      res.json({ favorited: true });
    } catch (error) { databaseError(res, error); }
  });

  return router;
}
