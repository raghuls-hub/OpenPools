"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationsRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
exports.notificationsRouter = (0, express_1.Router)();
// GET /api/notifications
exports.notificationsRouter.get("/", auth_1.requireAuth, async (req, res) => {
    const { unreadOnly, page = "1", pageSize = "20" } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    let query = db_1.db.select().from(schema_1.notifications).where((0, drizzle_orm_1.eq)(schema_1.notifications.userId, req.user.id)).$dynamic();
    if (unreadOnly === "true")
        query = query.where((0, drizzle_orm_1.isNull)(schema_1.notifications.readAt));
    const rows = await query.orderBy((0, drizzle_orm_1.desc)(schema_1.notifications.createdAt)).limit(parseInt(pageSize)).offset(offset);
    res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});
// PATCH /api/notifications/:id/read
exports.notificationsRouter.patch("/:id/read", auth_1.requireAuth, async (req, res) => {
    const [n] = await db_1.db.select().from(schema_1.notifications).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.id, req.params.id), (0, drizzle_orm_1.eq)(schema_1.notifications.userId, req.user.id))).limit(1);
    if (!n)
        throw new errorHandler_1.NotFoundError("Notification");
    const [updated] = await db_1.db.update(schema_1.notifications).set({ readAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.notifications.id, n.id)).returning();
    res.json(updated);
});
// POST /api/notifications/read-all
exports.notificationsRouter.post("/read-all", auth_1.requireAuth, async (req, res) => {
    await db_1.db.update(schema_1.notifications).set({ readAt: new Date() }).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.userId, req.user.id), (0, drizzle_orm_1.isNull)(schema_1.notifications.readAt)));
    res.json({ message: "All notifications marked as read" });
});
// DELETE /api/notifications/:id
exports.notificationsRouter.delete("/:id", auth_1.requireAuth, async (req, res) => {
    await db_1.db.delete(schema_1.notifications).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.notifications.id, req.params.id), (0, drizzle_orm_1.eq)(schema_1.notifications.userId, req.user.id)));
    res.json({ message: "Notification deleted" });
});
// GET /api/notifications/preferences
exports.notificationsRouter.get("/preferences", auth_1.requireAuth, async (req, res) => {
    let [prefs] = await db_1.db.select().from(schema_1.notificationPreferences).where((0, drizzle_orm_1.eq)(schema_1.notificationPreferences.userId, req.user.id)).limit(1);
    if (!prefs) {
        [prefs] = await db_1.db.insert(schema_1.notificationPreferences).values({ userId: req.user.id }).returning();
    }
    res.json(prefs);
});
// PATCH /api/notifications/preferences
exports.notificationsRouter.patch("/preferences", auth_1.requireAuth, async (req, res) => {
    const body = zod_1.z.object({
        emailEnabled: zod_1.z.boolean().optional(),
        emailEventUpdates: zod_1.z.boolean().optional(),
        emailNewsletter: zod_1.z.boolean().optional(),
        emailTickets: zod_1.z.boolean().optional(),
        emailInvitations: zod_1.z.boolean().optional(),
        pushEnabled: zod_1.z.boolean().optional(),
    }).parse(req.body);
    const [existing] = await db_1.db.select().from(schema_1.notificationPreferences).where((0, drizzle_orm_1.eq)(schema_1.notificationPreferences.userId, req.user.id)).limit(1);
    if (!existing) {
        const [created] = await db_1.db.insert(schema_1.notificationPreferences).values({ userId: req.user.id, ...body }).returning();
        return res.json(created);
    }
    const [updated] = await db_1.db.update(schema_1.notificationPreferences).set({ ...body, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.notificationPreferences.userId, req.user.id)).returning();
    res.json(updated);
});
//# sourceMappingURL=routes.js.map