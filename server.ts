import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { requireDatabase } from "./server/database-guard.ts";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // MongoDB Connection
  const MONGODB_URI = process.env.MONGODB_URI;
  if (!MONGODB_URI || (!MONGODB_URI.startsWith("mongodb://") && !MONGODB_URI.startsWith("mongodb+srv://"))) {
    console.warn("MONGODB_URI is missing or invalid. Please provide a valid connection string starting with 'mongodb://' or 'mongodb+srv://' in the Settings > Secrets or .env file. Database connection skipped.");
  } else {
    try {
      await mongoose.connect(MONGODB_URI);
      console.log("Connected to MongoDB successfully");
    } catch (err) {
      console.error("MongoDB connection error:", err);
    }
  }

  app.use(express.json());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", db: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
  });

  app.use(
    ["/api/prompts", "/api/collections", "/api/favorites"],
    requireDatabase(() => mongoose.connection.readyState === 1),
  );

  // Prompt Routes (MongoDB)
  const { PromptModel } = await import("./models/Prompt.ts");
  const { CollectionModel } = await import("./models/Collection.ts");
  const { FavoriteModel } = await import("./models/Favorite.ts");

  app.get("/api/prompts", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) return res.status(400).json({ error: "userId required" });
      const prompts = await PromptModel.find({ userId }).sort({ createdAt: -1 });
      res.json(prompts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/prompts", async (req, res) => {
    try {
      const prompt = new PromptModel(req.body);
      await prompt.save();
      res.json(prompt);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/prompts/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const prompt = await PromptModel.findByIdAndUpdate(id, { ...req.body, updatedAt: new Date() }, { new: true });
      res.json(prompt);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/prompts/:id", async (req, res) => {
    try {
      await PromptModel.findByIdAndDelete(req.params.id);
      // Also delete favorites associated with this prompt
      await FavoriteModel.deleteMany({ promptId: req.params.id });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Collection Routes
  app.get("/api/collections", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) return res.status(400).json({ error: "userId required" });
      const collections = await CollectionModel.find({ userId }).sort({ createdAt: -1 });
      res.json(collections);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/collections", async (req, res) => {
    try {
      const collection = new CollectionModel(req.body);
      await collection.save();
      res.json(collection);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Favorite Routes
  app.get("/api/favorites", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) return res.status(400).json({ error: "userId required" });
      const favorites = await FavoriteModel.find({ userId }).populate('promptId');
      // Filter out favorites where prompt might have been deleted (if any orphans left)
      const validFavorites = favorites.filter(f => f.promptId);
      const prompts = validFavorites.map(f => f.promptId);
      res.json(prompts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/favorites/toggle", async (req, res) => {
    try {
      const { userId, promptId } = req.body;
      const existing = await FavoriteModel.findOne({ userId, promptId });
      if (existing) {
        await FavoriteModel.deleteOne({ userId, promptId });
        res.json({ favorited: false });
      } else {
        const favorite = new FavoriteModel({ userId, promptId });
        await favorite.save();
        res.json({ favorited: true });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
