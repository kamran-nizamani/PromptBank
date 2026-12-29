import type { RequestHandler } from "express";

export type VerifyIdentity = (token: string) => Promise<{ uid: string }>;

export function requireVaultIdentity(verify: VerifyIdentity): RequestHandler {
  return async (req, res, next) => {
    const authorization = req.get("authorization") || "";
    const match = /^Bearer ([^\s,]+)$/i.exec(authorization);
    if (!match || match[1].length > 8192) {
      res.status(401).json({ error: "Sign-in required." });
      return;
    }
    let uid: string;
    try {
      ({ uid } = await verify(match[1]));
      if (typeof uid !== "string" || !uid || uid.length > 128) throw new Error();
    } catch {
      res.status(401).json({ error: "Invalid or expired sign-in." });
      return;
    }

    // The browser previously supplied a userId. Never trust it, even when
    // a token is valid. Reject mismatches; scope every query to verified uid.
    if ((req.query.userId !== undefined && req.query.userId !== uid) ||
        (req.body?.userId !== undefined && req.body.userId !== uid)) {
      res.status(403).json({ error: "Account does not match sign-in." });
      return;
    }
    res.locals.uid = uid;
    next();
  };
}
