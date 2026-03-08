import { Router, Request, Response } from "express";
import { ilike, sql } from "drizzle-orm";
import { db } from "../../db";
import { cities } from "../../db/schema";

export const geoRouter = Router();

// GET /api/cities?q=Vienna
geoRouter.get("/", async (req: Request, res: Response) => {
  const q = (req.query.q as string) || "";
  if (q.length < 2) { res.json([]); return; }
  const results = await db.select().from(cities)
    .where(ilike(cities.name, `%${q}%`))
    .limit(20)
    .orderBy(cities.name);
  res.json(results);
});
