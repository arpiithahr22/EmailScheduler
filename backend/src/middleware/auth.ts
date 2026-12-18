import type { NextFunction, Request, Response } from "express";
import { OAuth2Client } from "google-auth-library";
import { config } from "../config";

const client = config.googleClientId
  ? new OAuth2Client(config.googleClientId)
  : null;

/**
 * Verifies the Google ID token sent as "Authorization: Bearer <token>".
 * If GOOGLE_CLIENT_ID is not configured, auth is disabled (local demo mode)
 * and res.locals.userEmail is null.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!client) {
    res.locals.userEmail = null;
    return next();
  }

  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const ticket = await client.verifyIdToken({
      idToken: header.slice(7),
      audience: config.googleClientId,
    });

    const payload = ticket.getPayload();

    if (!payload?.email || !payload.email_verified) {
      return res.status(401).json({ message: "Unverified Google account" });
    }

    res.locals.userEmail = payload.email;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}
