import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { requireDatabase } from "./server/database-guard.ts";
import { createDataRouter } from "./server/data-routes.ts";
import { createAiRouter, createGeminiProvider } from "./server/ai-routes.ts";
import { readFileSync } from "node:fs";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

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

  // API responses may contain private prompt data or live authentication state.
  // Apply before JSON parsing and database/auth middleware, including failures.
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(express.json());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", db: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
  });

  app.use(
    ["/api/prompts", "/api/collections", "/api/favorites"],
    requireDatabase(() => mongoose.connection.readyState === 1),
  );

  // Use the same Firebase project as the browser client; never trust request userId.
  const firebaseConfig = JSON.parse(readFileSync(new URL("./firebase-applet-config.json", import.meta.url), "utf8"));
  const projectId = firebaseConfig.projectId;
  if (typeof projectId !== "string" || !projectId) throw new Error("Firebase project ID missing.");
  if (process.env.NODE_ENV === "production" && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("Firebase Auth emulator must not be enabled in production.");
  }
  const firebaseApp = getApps().find(app => app.name === "promptbank-auth") ?? initializeApp({ projectId }, "promptbank-auth");
  const verify = (token: string) => getAuth(firebaseApp).verifyIdToken(token);
  app.use("/api/ai", createAiRouter(verify, createGeminiProvider(
    process.env.GEMINI_API_KEY, process.env.PROMPTBANK_ENABLE_AI === "true",
  )));
  app.use("/api", createDataRouter(verify));

  // Do not let an unrecognized API request fall through to the SPA document.
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Unknown API route." });
  });

  // Express's default error page can return HTML or development stack traces.
  // Keep the API contract JSON without echoing request text or exception details.
  const apiError: express.ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
      ? error.status : 500;
    const message = status === 413 ? "API request too large." :
      status === 415 ? "Unsupported API request encoding." :
      status === 500 ? "API request failed." : "Invalid API request.";
    res.status(status).json({ error: message });
  };
  app.use("/api", apiError);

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
