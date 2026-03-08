import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { db } from "../db";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  isStaff: boolean;
  isSuperuser: boolean;
  isActive: boolean;
  emailVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ detail: "Authentication required" });
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as { sub: string; jti?: string };
    // Attach user info from token; full user load done per-request when needed
    req.user = {
      id: decoded.sub,
      username: "",
      email: "",
      isStaff: false,
      isSuperuser: false,
      isActive: true,
      emailVerified: true,
    };
    next();
  } catch {
    res.status(401).json({ detail: "Invalid or expired token" });
  }
}

export async function loadUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) return next();
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user.id)).limit(1);
    if (!user || !user.isActive) {
      res.status(401).json({ detail: "User not found or inactive" });
      return;
    }
    req.user = {
      id: user.id,
      username: user.username,
      email: user.email,
      isStaff: user.isStaff,
      isSuperuser: user.isSuperuser,
      isActive: user.isActive,
      emailVerified: user.emailVerified,
    };
    next();
  } catch {
    res.status(500).json({ detail: "Internal server error" });
  }
}

export function requireStaff(req: Request, res: Response, next: NextFunction): void {
  if (!req.user?.isStaff && !req.user?.isSuperuser) {
    res.status(403).json({ detail: "Staff access required" });
    return;
  }
  next();
}

export function requireSuperuser(req: Request, res: Response, next: NextFunction): void {
  if (!req.user?.isSuperuser) {
    res.status(403).json({ detail: "Superuser access required" });
    return;
  }
  next();
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as { sub: string };
    req.user = {
      id: decoded.sub,
      username: "",
      email: "",
      isStaff: false,
      isSuperuser: false,
      isActive: true,
      emailVerified: true,
    };
  } catch {
    // Ignore invalid token in optional mode
  }
  next();
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) return authHeader.slice(7);
  return null;
}
