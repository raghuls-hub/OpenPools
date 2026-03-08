"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
exports.adminRouter = (0, express_1.Router)();
// All admin routes require staff access
exports.adminRouter.use(auth_1.requireAuth, auth_1.loadUser, auth_1.requireStaff);
// ─── Users ───────────────────────────────────────────────────────────────────
exports.adminRouter.get("/users", async (req, res) => {
    const { q, page = "1", pageSize = "25" } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    let query = db_1.db.select({ id: schema_1.users.id, username: schema_1.users.username, email: schema_1.users.email, isActive: schema_1.users.isActive, isStaff: schema_1.users.isStaff, emailVerified: schema_1.users.emailVerified, dateJoined: schema_1.users.dateJoined })
        .from(schema_1.users).$dynamic();
    if (q)
        query = query.where((0, drizzle_orm_1.ilike)(schema_1.users.username, `%${q}%`));
    const rows = await query.orderBy((0, drizzle_orm_1.desc)(schema_1.users.dateJoined)).limit(parseInt(pageSize)).offset(offset);
    const [{ count }] = await db_1.db.select({ count: (0, drizzle_orm_1.sql) `count(*)::int` }).from(schema_1.users);
    res.json({ results: rows, total: count, page: parseInt(page), pageSize: parseInt(pageSize) });
});
exports.adminRouter.get("/users/:id", async (req, res) => {
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.params.id)).limit(1);
    if (!user)
        throw new errorHandler_1.NotFoundError("User");
    res.json(user);
});
exports.adminRouter.patch("/users/:id", async (req, res) => {
    const body = zod_1.z.object({ isActive: zod_1.z.boolean().optional(), isStaff: zod_1.z.boolean().optional() }).parse(req.body);
    const [updated] = await db_1.db.update(schema_1.users).set({ ...body, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.params.id)).returning();
    if (!updated)
        throw new errorHandler_1.NotFoundError("User");
    res.json(updated);
});
// ─── Organizations ─────────────────────────────────────────────────────────────
exports.adminRouter.get("/organizations", async (req, res) => {
    const { page = "1", pageSize = "25" } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    const rows = await db_1.db.select().from(schema_1.organizations).orderBy((0, drizzle_orm_1.desc)(schema_1.organizations.createdAt)).limit(parseInt(pageSize)).offset(offset);
    const [{ count }] = await db_1.db.select({ count: (0, drizzle_orm_1.sql) `count(*)::int` }).from(schema_1.organizations);
    res.json({ results: rows, total: count, page: parseInt(page), pageSize: parseInt(pageSize) });
});
// ─── Events ──────────────────────────────────────────────────────────────────
exports.adminRouter.get("/events", async (req, res) => {
    const { page = "1", pageSize = "25", status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    let query = db_1.db.select().from(schema_1.events).$dynamic();
    if (status)
        query = query.where((0, drizzle_orm_1.eq)(schema_1.events.status, status));
    const rows = await query.orderBy((0, drizzle_orm_1.desc)(schema_1.events.createdAt)).limit(parseInt(pageSize)).offset(offset);
    res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});
exports.adminRouter.patch("/events/:id", async (req, res) => {
    const body = zod_1.z.object({ status: zod_1.z.string().optional(), visibility: zod_1.z.string().optional() }).parse(req.body);
    const [updated] = await db_1.db.update(schema_1.events).set({ ...body, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).returning();
    if (!updated)
        throw new errorHandler_1.NotFoundError("Event");
    res.json(updated);
});
// ─── Tickets ─────────────────────────────────────────────────────────────────
exports.adminRouter.get("/tickets", async (req, res) => {
    const { page = "1", pageSize = "25" } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    const rows = await db_1.db.select().from(schema_1.tickets).orderBy((0, drizzle_orm_1.desc)(schema_1.tickets.createdAt)).limit(parseInt(pageSize)).offset(offset);
    res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});
// ─── Discount Codes ────────────────────────────────────────────────────────────
exports.adminRouter.get("/discount-codes", async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.discountCodes).orderBy((0, drizzle_orm_1.desc)(schema_1.discountCodes.createdAt));
    res.json({ results: rows });
});
exports.adminRouter.delete("/discount-codes/:id", async (req, res) => {
    await db_1.db.delete(schema_1.discountCodes).where((0, drizzle_orm_1.eq)(schema_1.discountCodes.id, req.params.id));
    res.json({ message: "Discount code deleted" });
});
// ─── Global Bans ─────────────────────────────────────────────────────────────
exports.adminRouter.get("/global-bans", async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.globalBans).orderBy((0, drizzle_orm_1.desc)(schema_1.globalBans.createdAt));
    res.json({ results: rows });
});
exports.adminRouter.post("/global-bans", async (req, res) => {
    const body = zod_1.z.object({
        banType: zod_1.z.enum(["email", "domain", "telegram"]),
        value: zod_1.z.string().min(1),
        reason: zod_1.z.string().optional(),
    }).parse(req.body);
    const [ban] = await db_1.db.insert(schema_1.globalBans).values({
        ...body,
        normalizedValue: body.value.toLowerCase().trim(),
        createdById: req.user.id,
    }).returning();
    res.status(201).json(ban);
});
exports.adminRouter.delete("/global-bans/:id", async (req, res) => {
    await db_1.db.delete(schema_1.globalBans).where((0, drizzle_orm_1.eq)(schema_1.globalBans.id, req.params.id));
    res.json({ message: "Ban removed" });
});
// ─── Notifications (admin view) ───────────────────────────────────────────────
exports.adminRouter.get("/notifications", async (req, res) => {
    const { page = "1", pageSize = "25" } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    const rows = await db_1.db.select().from(schema_1.notifications).orderBy((0, drizzle_orm_1.desc)(schema_1.notifications.createdAt)).limit(parseInt(pageSize)).offset(offset);
    res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});
exports.adminRouter.delete("/notifications/:id", async (req, res) => {
    await db_1.db.delete(schema_1.notifications).where((0, drizzle_orm_1.eq)(schema_1.notifications.id, req.params.id));
    res.json({ message: "Notification deleted" });
});
// ─── Site Settings ─────────────────────────────────────────────────────────────
exports.adminRouter.get("/site-settings", async (req, res) => {
    const [settings] = await db_1.db.select().from(schema_1.siteSettings).limit(1);
    res.json(settings || {});
});
exports.adminRouter.patch("/site-settings", async (req, res) => {
    const body = zod_1.z.object({
        siteName: zod_1.z.string().optional(),
        maintenanceMessage: zod_1.z.string().optional(),
        maintenanceSeverity: zod_1.z.enum(["info", "warning", "critical"]).optional(),
        maintenanceBannerActive: zod_1.z.boolean().optional(),
        maintenanceScheduledAt: zod_1.z.string().datetime().nullable().optional(),
        maintenanceEndsAt: zod_1.z.string().datetime().nullable().optional(),
    }).parse(req.body);
    const [existing] = await db_1.db.select({ id: schema_1.siteSettings.id }).from(schema_1.siteSettings).limit(1);
    if (!existing) {
        const [created] = await db_1.db.insert(schema_1.siteSettings).values({
            ...body,
            maintenanceScheduledAt: body.maintenanceScheduledAt ? new Date(body.maintenanceScheduledAt) : undefined,
            maintenanceEndsAt: body.maintenanceEndsAt ? new Date(body.maintenanceEndsAt) : undefined,
        }).returning();
        return res.json(created);
    }
    const [updated] = await db_1.db.update(schema_1.siteSettings).set({
        ...body,
        maintenanceScheduledAt: body.maintenanceScheduledAt ? new Date(body.maintenanceScheduledAt) : null,
        maintenanceEndsAt: body.maintenanceEndsAt ? new Date(body.maintenanceEndsAt) : null,
        updatedAt: new Date(),
    }).where((0, drizzle_orm_1.eq)(schema_1.siteSettings.id, existing.id)).returning();
    res.json(updated);
});
// ─── Legal ─────────────────────────────────────────────────────────────────────
exports.adminRouter.get("/legal", async (req, res) => {
    const [docs] = await db_1.db.select().from(schema_1.legal).limit(1);
    res.json(docs || {});
});
exports.adminRouter.patch("/legal", async (req, res) => {
    const body = zod_1.z.object({ termsOfService: zod_1.z.string().optional(), privacyPolicy: zod_1.z.string().optional() }).parse(req.body);
    const [existing] = await db_1.db.select({ id: schema_1.legal.id }).from(schema_1.legal).limit(1);
    if (!existing) {
        const [created] = await db_1.db.insert(schema_1.legal).values(body).returning();
        return res.json(created);
    }
    const [updated] = await db_1.db.update(schema_1.legal).set({ ...body, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.legal.id, existing.id)).returning();
    res.json(updated);
});
// ─── Stats dashboard ─────────────────────────────────────────────────────────
exports.adminRouter.get("/stats", async (_req, res) => {
    const [[{ userCount }], [{ orgCount }], [{ eventCount }], [{ ticketCount }]] = await Promise.all([
        db_1.db.select({ userCount: (0, drizzle_orm_1.sql) `count(*)::int` }).from(schema_1.users),
        db_1.db.select({ orgCount: (0, drizzle_orm_1.sql) `count(*)::int` }).from(schema_1.organizations),
        db_1.db.select({ eventCount: (0, drizzle_orm_1.sql) `count(*)::int` }).from(schema_1.events),
        db_1.db.select({ ticketCount: (0, drizzle_orm_1.sql) `count(*)::int` }).from(schema_1.tickets),
    ]);
    res.json({ userCount, orgCount, eventCount, ticketCount });
});
//# sourceMappingURL=routes.js.map