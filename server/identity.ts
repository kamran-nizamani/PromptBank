import type { RequestHandler } from "express";

export type VerifyIdentity = (token: string) => Promise<{ uid: string }>;

/** Trust only the UID returned by the server's token verifier. */
export function requireIdentity(verify: VerifyIdentity): RequestHandler {
  return async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get("authorization") ?? "");
    if (!match) {
      res.status(401).json({ error: "Sign in to access your prompt bank." });
      return;
    }
    let uid: string;
    try {
      ({ uid } = await verify(match[1]));
      if (typeof uid !== "string" || !uid) throw new Error("Invalid identity");
    } catch {
      res.status(401).json({ error: "Invalid or expired sign-in token." });
      return;
    }
    // Older clients supply a userId; it can never select a different owner.
    if ((req.query.userId !== undefined && req.query.userId !== uid) ||
        (req.body?.userId !== undefined && req.body.userId !== uid)) {
      res.status(403).json({ error: "Account does not match the signed-in user." });
      return;
    }
    res.locals.userId = uid;
    next();
  };
}
