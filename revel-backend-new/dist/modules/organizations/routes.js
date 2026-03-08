"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.organizationsRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const multer_1 = __importDefault(require("multer"));
const sharp_1 = __importDefault(require("sharp"));
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
const storage_1 = require("../../utils/storage");
exports.organizationsRouter = (0, express_1.Router)();
const upload = (0, multer_1.default)({ storage: multer_1.default.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
function makeSlug(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
const createOrgSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(255),
    description: zod_1.z.string().max(2000).optional(),
    website: zod_1.z.string().url().optional(),
    isPublic: zod_1.z.boolean().default(true),
    cityId: zod_1.z.string().uuid().optional(),
});
async function ensureOwnerOrStaff(orgId, userId) {
    const [org] = await db_1.db.select().from(schema_1.organizations).where((0, drizzle_orm_1.eq)(schema_1.organizations.id, orgId)).limit(1);
    if (!org)
        throw new errorHandler_1.NotFoundError("Organization");
    if (org.ownerId === userId)
        return;
    const [staff] = await db_1.db.select().from(schema_1.organizationMembers)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.organizationMembers.organizationId, orgId), (0, drizzle_orm_1.eq)(schema_1.organizationMembers.userId, userId), (0, drizzle_orm_1.eq)(schema_1.organizationMembers.role, "staff"))).limit(1);
    if (!staff)
        throw new errorHandler_1.ForbiddenError("Owner or staff access required");
}
// GET /api/organizations
exports.organizationsRouter.get("/", auth_1.optionalAuth, async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.organizations).where((0, drizzle_orm_1.eq)(schema_1.organizations.isPublic, true)).orderBy(schema_1.organizations.name);
    res.json(rows);
});
// POST /api/organizations
exports.organizationsRouter.post("/", auth_1.requireAuth, async (req, res) => {
    const body = createOrgSchema.parse(req.body);
    const baseSlug = makeSlug(body.name);
    const [existing] = await db_1.db.select({ id: schema_1.organizations.id }).from(schema_1.organizations).where((0, drizzle_orm_1.eq)(schema_1.organizations.slug, baseSlug)).limit(1);
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-5)}` : baseSlug;
    const [org] = await db_1.db.insert(schema_1.organizations).values({ ...body, slug, ownerId: req.user.id }).returning();
    res.status(201).json(org);
});
// GET /api/organizations/:slug
exports.organizationsRouter.get("/:slug", auth_1.optionalAuth, async (req, res) => {
    const [org] = await db_1.db.select().from(schema_1.organizations).where((0, drizzle_orm_1.eq)(schema_1.organizations.slug, req.params.slug)).limit(1);
    if (!org)
        throw new errorHandler_1.NotFoundError("Organization");
    res.json(org);
});
// PATCH /api/organizations/:id
exports.organizationsRouter.patch("/:id", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    const body = createOrgSchema.partial().parse(req.body);
    const [updated] = await db_1.db.update(schema_1.organizations).set({ ...body, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.organizations.id, req.params.id)).returning();
    res.json(updated);
});
// POST /api/organizations/:id/logo
exports.organizationsRouter.post("/:id/logo", auth_1.requireAuth, upload.single("file"), async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    if (!req.file)
        throw new errorHandler_1.AppError(400, "No file uploaded");
    const processed = await (0, sharp_1.default)(req.file.buffer).resize(300, 300, { fit: "cover" }).webp().toBuffer();
    const key = await (0, storage_1.uploadFile)(processed, "image/webp", `org-logos/${req.params.id}`, "logo.webp");
    const [updated] = await db_1.db.update(schema_1.organizations).set({ logo: key, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.organizations.id, req.params.id)).returning();
    res.json({ logo: (0, storage_1.getPublicUrl)(key) });
});
// ─── Members ─────────────────────────────────────────────────────────────────
exports.organizationsRouter.get("/:id/members", auth_1.requireAuth, async (req, res) => {
    const rows = await db_1.db
        .select({ member: schema_1.organizationMembers, user: { id: schema_1.users.id, username: schema_1.users.username, preferredName: schema_1.users.preferredName, email: schema_1.users.email } })
        .from(schema_1.organizationMembers)
        .innerJoin(schema_1.users, (0, drizzle_orm_1.eq)(schema_1.organizationMembers.userId, schema_1.users.id))
        .where((0, drizzle_orm_1.eq)(schema_1.organizationMembers.organizationId, req.params.id));
    res.json(rows);
});
exports.organizationsRouter.post("/:id/members/invite", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    const { userId } = zod_1.z.object({ userId: zod_1.z.string().uuid() }).parse(req.body);
    const [inv] = await db_1.db.insert(schema_1.organizationInvitations)
        .values({ organizationId: req.params.id, invitedUserId: userId, invitedById: req.user.id })
        .onConflictDoNothing().returning();
    res.status(201).json(inv || { message: "Already invited" });
});
exports.organizationsRouter.patch("/:id/members/:userId", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    const { status, role } = zod_1.z.object({ status: zod_1.z.string().optional(), role: zod_1.z.string().optional() }).parse(req.body);
    const [updated] = await db_1.db.update(schema_1.organizationMembers)
        .set({ ...(status && { status }), ...(role && { role }), updatedAt: new Date() })
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.organizationMembers.organizationId, req.params.id), (0, drizzle_orm_1.eq)(schema_1.organizationMembers.userId, req.params.userId)))
        .returning();
    if (!updated)
        throw new errorHandler_1.NotFoundError("Member");
    res.json(updated);
});
// Accept invitation
exports.organizationsRouter.post("/invitations/:id/accept", auth_1.requireAuth, async (req, res) => {
    const [inv] = await db_1.db.select().from(schema_1.organizationInvitations).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.organizationInvitations.id, req.params.id), (0, drizzle_orm_1.eq)(schema_1.organizationInvitations.invitedUserId, req.user.id))).limit(1);
    if (!inv)
        throw new errorHandler_1.NotFoundError("Invitation");
    if (inv.status !== "pending")
        throw new errorHandler_1.AppError(400, "Invitation already processed");
    await db_1.db.update(schema_1.organizationInvitations).set({ status: "accepted", updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.organizationInvitations.id, inv.id));
    const [member] = await db_1.db.insert(schema_1.organizationMembers)
        .values({ organizationId: inv.organizationId, userId: req.user.id, status: "active" }).onConflictDoNothing().returning();
    res.json({ message: "Joined organization", member });
});
// ─── Blacklist ────────────────────────────────────────────────────────────────
exports.organizationsRouter.get("/:id/blacklist", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    const rows = await db_1.db.select().from(schema_1.blacklists).where((0, drizzle_orm_1.eq)(schema_1.blacklists.organizationId, req.params.id));
    res.json(rows);
});
exports.organizationsRouter.post("/:id/blacklist", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    const { userId, reason, isHard } = zod_1.z.object({ userId: zod_1.z.string().uuid(), reason: zod_1.z.string().optional(), isHard: zod_1.z.boolean().default(false) }).parse(req.body);
    await db_1.db.insert(schema_1.blacklists).values({ organizationId: req.params.id, userId, reason: reason || "", isHard, createdById: req.user.id }).onConflictDoNothing();
    // Remove from members
    await db_1.db.delete(schema_1.organizationMembers).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.organizationMembers.organizationId, req.params.id), (0, drizzle_orm_1.eq)(schema_1.organizationMembers.userId, userId)));
    res.status(201).json({ message: "User blacklisted" });
});
exports.organizationsRouter.delete("/:id/blacklist/:userId", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    await db_1.db.delete(schema_1.blacklists).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.blacklists.organizationId, req.params.id), (0, drizzle_orm_1.eq)(schema_1.blacklists.userId, req.params.userId)));
    res.json({ message: "Blacklist entry removed" });
});
// ─── Venues ───────────────────────────────────────────────────────────────────
exports.organizationsRouter.get("/:id/venues", auth_1.requireAuth, async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.venues).where((0, drizzle_orm_1.eq)(schema_1.venues.organizationId, req.params.id));
    res.json(rows);
});
exports.organizationsRouter.post("/:id/venues", auth_1.requireAuth, async (req, res) => {
    await ensureOwnerOrStaff(req.params.id, req.user.id);
    const body = zod_1.z.object({ name: zod_1.z.string().min(1), address: zod_1.z.string().optional(), capacity: zod_1.z.number().int().optional(), cityId: zod_1.z.string().uuid().optional() }).parse(req.body);
    const [venue] = await db_1.db.insert(schema_1.venues).values({ organizationId: req.params.id, ...body, capacity: body.capacity || 0, address: body.address || "" }).returning();
    res.status(201).json(venue);
});
//# sourceMappingURL=routes.js.map