import { Router, Request, Response } from "express";
import { z } from "zod";
import { eq, and, desc, isNull } from "drizzle-orm";
import { db } from "../../db";
import { notifications, notificationPreferences } from "../../db/schema";
import { requireAuth } from "../../middleware/auth";
import { NotFoundError } from "../../middleware/errorHandler";

export const notificationsRouter = Router();

// GET /api/notifications
notificationsRouter.get("/", requireAuth, async (req: Request, res: Response) => {
  const { unreadOnly, page = "1", pageSize = "20" } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);

  let query = db.select().from(notifications).where(eq(notifications.userId, req.user!.id)).$dynamic();
  if (unreadOnly === "true") query = query.where(isNull(notifications.readAt));

  const rows = await query.orderBy(desc(notifications.createdAt)).limit(parseInt(pageSize)).offset(offset);
  res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// PATCH /api/notifications/:id/read
notificationsRouter.patch("/:id/read", requireAuth, async (req: Request, res: Response) => {
  const [n] = await db.select().from(notifications).where(and(eq(notifications.id, req.params.id), eq(notifications.userId, req.user!.id))).limit(1);
  if (!n) throw new NotFoundError("Notification");
  const [updated] = await db.update(notifications).set({ readAt: new Date() }).where(eq(notifications.id, n.id)).returning();
  res.json(updated);
});

// POST /api/notifications/read-all
notificationsRouter.post("/read-all", requireAuth, async (req: Request, res: Response) => {
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, req.user!.id), isNull(notifications.readAt)));
  res.json({ message: "All notifications marked as read" });
});

// DELETE /api/notifications/:id
notificationsRouter.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  await db.delete(notifications).where(and(eq(notifications.id, req.params.id), eq(notifications.userId, req.user!.id)));
  res.json({ message: "Notification deleted" });
});

// GET /api/notifications/preferences
notificationsRouter.get("/preferences", requireAuth, async (req: Request, res: Response) => {
  let [prefs] = await db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, req.user!.id)).limit(1);
  if (!prefs) {
    [prefs] = await db.insert(notificationPreferences).values({ userId: req.user!.id }).returning();
  }
  res.json(prefs);
});

// PATCH /api/notifications/preferences
notificationsRouter.patch("/preferences", requireAuth, async (req: Request, res: Response) => {
  const body = z.object({
    emailEnabled: z.boolean().optional(),
    emailEventUpdates: z.boolean().optional(),
    emailNewsletter: z.boolean().optional(),
    emailTickets: z.boolean().optional(),
    emailInvitations: z.boolean().optional(),
    pushEnabled: z.boolean().optional(),
  }).parse(req.body);

  const [existing] = await db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, req.user!.id)).limit(1);
  if (!existing) {
    const [created] = await db.insert(notificationPreferences).values({ userId: req.user!.id, ...body }).returning();
    return res.json(created);
  }
  const [updated] = await db.update(notificationPreferences).set({ ...body, updatedAt: new Date() }).where(eq(notificationPreferences.userId, req.user!.id)).returning();
  res.json(updated);
});
