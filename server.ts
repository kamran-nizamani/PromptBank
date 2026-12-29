import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import firebaseConfig from "./firebase-applet-config.json" with { type: "json" };
import { createVaultRouter } from "./server/vault-routes.ts";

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

  // Verify client Firebase ID tokens against the same configured project.
  // Never allow the Admin SDK's unsigned emulator tokens at this boundary.
  const admin = initializeApp({ projectId: firebaseConfig.projectId });
  app.use("/api", createVaultRouter(async (token) => {
    if (process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error("Emulator tokens are not accepted.");
    return getAuth(admin).verifyIdToken(token);
  }, () => mongoose.connection.readyState === 1));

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
