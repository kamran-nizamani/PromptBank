import express from "express";
import mongoose from "mongoose";
import { PromptModel } from "../models/Prompt.ts";
import { CollectionModel } from "../models/Collection.ts";
import { FavoriteModel } from "../models/Favorite.ts";
import { requireDatabase } from "./database-guard.ts";
import { requireVaultIdentity } from "./vault-auth.ts";
import type { VerifyIdentity } from "./vault-auth.ts";

const promptFields = ["title", "content", "category", "tags", "isPublic", "collectionId", "aiScore"] as const;

function selectFields(body: unknown, fields: readonly string[]) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  return Object.fromEntries(fields.filter(field => Object.hasOwn(body, field))
    .map(field => [field, (body as Record<string, unknown>)[field]]));
}

function visiblePrompt(uid: string) {
  return { $or: [{ userId: uid }, { isPublic: true }] };
}

async function validCollection(value: unknown, uid: string) {
  if (value === undefined || value === null || value === "") return true;
  return typeof value === "string" && mongoose.isObjectIdOrHexString(value) &&
    Boolean(await CollectionModel.exists({ _id: value, userId: uid }));
}

export function createVaultRouter(verify: VerifyIdentity, connected: () => boolean) {
  const router = express.Router();
  router.use(["/prompts", "/collections", "/favorites"], requireDatabase(connected), requireVaultIdentity(verify));
  // Error details from storage can contain private input. No raw database
  // exceptions or token values are returned to the client.
  const failed = (res: express.Response) => res.status(500).json({ error: "Vault operation failed." });
  const missing = (res: express.Response) => res.status(404).json({ error: "Vault entry not found." });
  const invalid = (res: express.Response) => res.status(400).json({ error: "Invalid vault input." });

  router.get("/prompts", async (_req, res) => {
    try {
      res.json(await PromptModel.find({ userId: res.locals.uid }).sort({ createdAt: -1 }));
    } catch { failed(res); }
  });

  router.post("/prompts", async (req, res) => {
    try {
      const uid = res.locals.uid;
      const fields = selectFields(req.body, promptFields);
      if (!fields || !await validCollection(fields.collectionId, uid)) { invalid(res); return; }
      const prompt = new PromptModel({ ...fields, userId: uid });
      await prompt.save();
      res.json(prompt);
    } catch { failed(res); }
  });

  router.put("/prompts/:id", async (req, res) => {
    try {
      const uid = res.locals.uid;
      const fields = selectFields(req.body, promptFields);
      if (!mongoose.isObjectIdOrHexString(req.params.id) || !fields ||
          !await validCollection(fields.collectionId, uid)) { invalid(res); return; }
      const prompt = await PromptModel.findOneAndUpdate(
        { _id: req.params.id, userId: uid },
        { $set: { ...fields, updatedAt: new Date() } },
        { new: true, runValidators: true },
      );
      if (!prompt) { missing(res); return; }
      res.json(prompt);
    } catch { failed(res); }
  });

  router.delete("/prompts/:id", async (req, res) => {
    try {
      if (!mongoose.isObjectIdOrHexString(req.params.id)) { invalid(res); return; }
      const prompt = await PromptModel.findOneAndDelete({ _id: req.params.id, userId: res.locals.uid });
      if (!prompt) { missing(res); return; }
      await FavoriteModel.deleteMany({ promptId: req.params.id });
      res.json({ success: true });
    } catch { failed(res); }
  });

  router.get("/collections", async (_req, res) => {
    try {
      res.json(await CollectionModel.find({ userId: res.locals.uid }).sort({ createdAt: -1 }));
    } catch { failed(res); }
  });

  router.post("/collections", async (req, res) => {
    try {
      const fields = selectFields(req.body, ["name", "color"]);
      if (!fields) { invalid(res); return; }
      const collection = new CollectionModel({ ...fields, userId: res.locals.uid });
      await collection.save();
      res.json(collection);
    } catch { failed(res); }
  });

  router.get("/favorites", async (_req, res) => {
    try {
      const uid = res.locals.uid;
      const favorites = await FavoriteModel.find({ userId: uid }).populate({
        path: "promptId", match: visiblePrompt(uid),
      });
      // If a favorite is deleted or has since become private, don't expose it.
      res.json(favorites.filter(f => f.promptId).map(f => f.promptId));
    } catch { failed(res); }
  });

  router.post("/favorites/toggle", async (req, res) => {
    try {
      const uid = res.locals.uid;
      const promptId = req.body?.promptId;
      if (typeof promptId !== "string" || !mongoose.isObjectIdOrHexString(promptId)) { invalid(res); return; }
      if (!await PromptModel.exists({ _id: promptId, ...visiblePrompt(uid) })) {
        missing(res); return;
      }
      const filter = { userId: uid, promptId };
      const existing = await FavoriteModel.findOne(filter);
      if (existing) {
        await FavoriteModel.deleteOne(filter);
        res.json({ favorited: false });
      } else {
        await new FavoriteModel(filter).save();
        res.json({ favorited: true });
      }
    } catch { failed(res); }
  });

  return router;
}
