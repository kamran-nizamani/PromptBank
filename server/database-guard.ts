import type { RequestHandler } from "express";

/** Keep database-backed requests from buffering while MongoDB is unavailable. */
export function requireDatabase(isConnected: () => boolean): RequestHandler {
  return (_req, res, next) => {
    if (!isConnected()) {
      res.status(503).json({ error: "Database unavailable. Check MongoDB configuration." });
      return;
    }
    next();
  };
}
