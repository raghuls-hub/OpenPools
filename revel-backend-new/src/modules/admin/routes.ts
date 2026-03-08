import { Router, Request, Response } from "express";
import { z } from "zod";
import { eq, desc, ilike, and, sql } from "drizzle-orm";
import { db } from "../../db";
import { users, organizations, events, tickets, discountCodes, globalBans, notifications, siteSettings, legal } from "../../db/schema";
import { requireAuth, loadUser, requireStaff } from "../../middleware/auth";
import { NotFoundError } from "../../middleware/errorHandler";

export const adminRouter = Router();

// All admin routes require staff access
adminRouter.use(requireAuth, loadUser, requireStaff);

// ─── Users ───────────────────────────────────────────────────────────────────
adminRouter.get("/users", async (req: Request, res: Response) => {
  const { q, page = "1", pageSize = "25" } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  let query = db.select({ id: users.id, username: users.username, email: users.email, isActive: users.isActive, isStaff: users.isStaff, emailVerified: users.emailVerified, dateJoined: users.dateJoined })
    .from(users).$dynamic();
  if (q) query = query.where(ilike(users.username, `%${q}%`));
  const rows = await query.orderBy(desc(users.dateJoined)).limit(parseInt(pageSize)).offset(offset);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  res.json({ results: rows, total: count, page: parseInt(page), pageSize: parseInt(pageSize) });
});

adminRouter.get("/users/:id", async (req: Request, res: Response) => {
  const [user] = await db.select().from(users).where(eq(users.id, req.params.id)).limit(1);
  if (!user) throw new NotFoundError("User");
  res.json(user);
});

adminRouter.patch("/users/:id", async (req: Request, res: Response) => {
  const body = z.object({ isActive: z.boolean().optional(), isStaff: z.boolean().optional() }).parse(req.body);
  const [updated] = await db.update(users).set({ ...body, updatedAt: new Date() }).where(eq(users.id, req.params.id)).returning();
  if (!updated) throw new NotFoundError("User");
  res.json(updated);
});

// ─── Organizations ─────────────────────────────────────────────────────────────
adminRouter.get("/organizations", async (req: Request, res: Response) => {
  const { page = "1", pageSize = "25" } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  const rows = await db.select().from(organizations).orderBy(desc(organizations.createdAt)).limit(parseInt(pageSize)).offset(offset);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(organizations);
  res.json({ results: rows, total: count, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// ─── Events ──────────────────────────────────────────────────────────────────
adminRouter.get("/events", async (req: Request, res: Response) => {
  const { page = "1", pageSize = "25", status } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  let query = db.select().from(events).$dynamic();
  if (status) query = query.where(eq(events.status, status));
  const rows = await query.orderBy(desc(events.createdAt)).limit(parseInt(pageSize)).offset(offset);
  res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});

adminRouter.patch("/events/:id", async (req: Request, res: Response) => {
  const body = z.object({ status: z.string().optional(), visibility: z.string().optional() }).parse(req.body);
  const [updated] = await db.update(events).set({ ...body, updatedAt: new Date() }).where(eq(events.id, req.params.id)).returning();
  if (!updated) throw new NotFoundError("Event");
  res.json(updated);
});

// ─── Tickets ─────────────────────────────────────────────────────────────────
adminRouter.get("/tickets", async (req: Request, res: Response) => {
  const { page = "1", pageSize = "25" } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  const rows = await db.select().from(tickets).orderBy(desc(tickets.createdAt)).limit(parseInt(pageSize)).offset(offset);
  res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// ─── Discount Codes ────────────────────────────────────────────────────────────
adminRouter.get("/discount-codes", async (req: Request, res: Response) => {
  const rows = await db.select().from(discountCodes).orderBy(desc(discountCodes.createdAt));
  res.json({ results: rows });
});

adminRouter.delete("/discount-codes/:id", async (req: Request, res: Response) => {
  await db.delete(discountCodes).where(eq(discountCodes.id, req.params.id));
  res.json({ message: "Discount code deleted" });
});

// ─── Global Bans ─────────────────────────────────────────────────────────────
adminRouter.get("/global-bans", async (req: Request, res: Response) => {
  const rows = await db.select().from(globalBans).orderBy(desc(globalBans.createdAt));
  res.json({ results: rows });
});

adminRouter.post("/global-bans", async (req: Request, res: Response) => {
  const body = z.object({
    banType: z.enum(["email", "domain", "telegram"]),
    value: z.string().min(1),
    reason: z.string().optional(),
  }).parse(req.body);
  const [ban] = await db.insert(globalBans).values({
    ...body,
    normalizedValue: body.value.toLowerCase().trim(),
    createdById: req.user!.id,
  }).returning();
  res.status(201).json(ban);
});

adminRouter.delete("/global-bans/:id", async (req: Request, res: Response) => {
  await db.delete(globalBans).where(eq(globalBans.id, req.params.id));
  res.json({ message: "Ban removed" });
});

// ─── Notifications (admin view) ───────────────────────────────────────────────
adminRouter.get("/notifications", async (req: Request, res: Response) => {
  const { page = "1", pageSize = "25" } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  const rows = await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(parseInt(pageSize)).offset(offset);
  res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});

adminRouter.delete("/notifications/:id", async (req: Request, res: Response) => {
  await db.delete(notifications).where(eq(notifications.id, req.params.id));
  res.json({ message: "Notification deleted" });
});

// ─── Site Settings ─────────────────────────────────────────────────────────────
adminRouter.get("/site-settings", async (req: Request, res: Response) => {
  const [settings] = await db.select().from(siteSettings).limit(1);
  res.json(settings || {});
});

adminRouter.patch("/site-settings", async (req: Request, res: Response) => {
  const body = z.object({
    siteName: z.string().optional(),
    maintenanceMessage: z.string().optional(),
    maintenanceSeverity: z.enum(["info", "warning", "critical"]).optional(),
    maintenanceBannerActive: z.boolean().optional(),
    maintenanceScheduledAt: z.string().datetime().nullable().optional(),
    maintenanceEndsAt: z.string().datetime().nullable().optional(),
  }).parse(req.body);

  const [existing] = await db.select({ id: siteSettings.id }).from(siteSettings).limit(1);
  if (!existing) {
    const [created] = await db.insert(siteSettings).values({
      ...body,
      maintenanceScheduledAt: body.maintenanceScheduledAt ? new Date(body.maintenanceScheduledAt) : undefined,
      maintenanceEndsAt: body.maintenanceEndsAt ? new Date(body.maintenanceEndsAt) : undefined,
    }).returning();
    return res.json(created);
  }
  const [updated] = await db.update(siteSettings).set({
    ...body,
    maintenanceScheduledAt: body.maintenanceScheduledAt ? new Date(body.maintenanceScheduledAt) : null,
    maintenanceEndsAt: body.maintenanceEndsAt ? new Date(body.maintenanceEndsAt) : null,
    updatedAt: new Date(),
  }).where(eq(siteSettings.id, existing.id)).returning();
  res.json(updated);
});

// ─── Legal ─────────────────────────────────────────────────────────────────────
adminRouter.get("/legal", async (req: Request, res: Response) => {
  const [docs] = await db.select().from(legal).limit(1);
  res.json(docs || {});
});

adminRouter.patch("/legal", async (req: Request, res: Response) => {
  const body = z.object({ termsOfService: z.string().optional(), privacyPolicy: z.string().optional() }).parse(req.body);
  const [existing] = await db.select({ id: legal.id }).from(legal).limit(1);
  if (!existing) {
    const [created] = await db.insert(legal).values(body).returning();
    return res.json(created);
  }
  const [updated] = await db.update(legal).set({ ...body, updatedAt: new Date() }).where(eq(legal.id, existing.id)).returning();
  res.json(updated);
});

// ─── Stats dashboard ─────────────────────────────────────────────────────────
adminRouter.get("/stats", async (_req: Request, res: Response) => {
  const [[{ userCount }], [{ orgCount }], [{ eventCount }], [{ ticketCount }]] = await Promise.all([
    db.select({ userCount: sql<number>`count(*)::int` }).from(users),
    db.select({ orgCount: sql<number>`count(*)::int` }).from(organizations),
    db.select({ eventCount: sql<number>`count(*)::int` }).from(events),
    db.select({ ticketCount: sql<number>`count(*)::int` }).from(tickets),
  ]);
  res.json({ userCount, orgCount, eventCount, ticketCount });
});
