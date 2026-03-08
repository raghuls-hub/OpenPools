"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.eventsRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const slugify_1 = __importDefault(require("slugify"));
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
const recommendations_1 = require("./recommendations");
exports.eventsRouter = (0, express_1.Router)();
function makeSlug(name, suffix) {
    return (0, slugify_1.default)(name, { lower: true, strict: true }) + (suffix ? `-${suffix}` : "");
}
const createEventSchema = zod_1.z.object({
    organizationId: zod_1.z.string().uuid(),
    name: zod_1.z.string().min(1).max(255),
    description: zod_1.z.string().optional(),
    visibility: zod_1.z.enum(["public", "private", "members_only"]).default("private"),
    startAt: zod_1.z.coerce.date(),
    endAt: zod_1.z.coerce.date(),
    maxAttendees: zod_1.z.number().int().min(0).default(0),
    requiresTicket: zod_1.z.boolean().default(true),
    requiresFullProfile: zod_1.z.boolean().default(false),
    venueId: zod_1.z.string().uuid().optional(),
    cityId: zod_1.z.string().uuid().optional(),
    address: zod_1.z.string().max(500).optional(),
    addressVisibility: zod_1.z.enum(["public", "private", "members_only", "staff_only", "attendees_only"]).default("public"),
    waitlistOpen: zod_1.z.boolean().default(false),
    potluckOpen: zod_1.z.boolean().default(false),
    acceptInvitationRequests: zod_1.z.boolean().default(false),
    rsvpBefore: zod_1.z.coerce.date().optional(),
    applyBefore: zod_1.z.coerce.date().optional(),
    checkInStartsAt: zod_1.z.coerce.date().optional(),
    checkInEndsAt: zod_1.z.coerce.date().optional(),
    maxTicketsPerUser: zod_1.z.number().int().min(1).default(1),
    eventSeriesId: zod_1.z.string().uuid().optional(),
    tagIds: zod_1.z.array(zod_1.z.string().uuid()).optional(),
});
async function ensureOrgOwnerOrStaff(orgId, userId) {
    const [org] = await db_1.db.select({ ownerId: schema_1.organizations.ownerId })
        .from(schema_1.organizations).where((0, drizzle_orm_1.eq)(schema_1.organizations.id, orgId)).limit(1);
    if (!org)
        throw new errorHandler_1.NotFoundError("Organization");
    if (org.ownerId === userId)
        return;
    const [staff] = await db_1.db.select({ id: schema_1.organizationMembers.id })
        .from(schema_1.organizationMembers)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.organizationMembers.organizationId, orgId), (0, drizzle_orm_1.eq)(schema_1.organizationMembers.userId, userId), (0, drizzle_orm_1.eq)(schema_1.organizationMembers.role, "staff")))
        .limit(1);
    if (!staff)
        throw new errorHandler_1.ForbiddenError("You must be an organization owner or staff to perform this action");
}
// GET /api/events/recommendations
exports.eventsRouter.get("/recommendations", auth_1.requireAuth, async (req, res) => {
    const user = req.user;
    const language = user.language || "en";
    const results = await (0, recommendations_1.getRecommendedEventsForUser)(user.id, language, user.currentLocation, user.nativeLanguage, user.interestedLanguage);
    res.json({ results });
});
// POST /api/events/track-search
exports.eventsRouter.post("/track-search", auth_1.optionalAuth, async (req, res) => {
    if (!req.user)
        return res.json({ message: "Guest search not tracked" });
    const { q } = zod_1.z.object({ q: zod_1.z.string().min(1) }).parse(req.body);
    await db_1.db.insert(schema_1.userSearchHistory).values({
        userId: req.user.id,
        query: q,
    });
    res.status(201).json({ success: true });
});
// GET /api/events/filters
exports.eventsRouter.get("/filters", auth_1.optionalAuth, async (req, res) => {
    const allEvents = await db_1.db.select({
        name: schema_1.events.name,
        description: schema_1.events.description,
        orgId: schema_1.organizations.id,
        orgName: schema_1.organizations.name,
        region: schema_1.cities.name,
        country: schema_1.cities.country
    })
        .from(schema_1.events)
        .leftJoin(schema_1.organizations, (0, drizzle_orm_1.eq)(schema_1.events.organizationId, schema_1.organizations.id))
        .leftJoin(schema_1.cities, (0, drizzle_orm_1.eq)(schema_1.events.cityId, schema_1.cities.id))
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.events.visibility, "public"), (0, drizzle_orm_1.inArray)(schema_1.events.status, ["open", "published"])));
    const LANGUAGES = ["Hindi", "Tamil", "Telugu", "English", "Spanish", "French", "German", "Japanese", "Korean", "Mandarin", "Italian", "Arabic", "Russian", "Portuguese"];
    const languagesSet = new Set();
    const regionsSet = new Set();
    const organizersMap = new Map();
    for (const e of allEvents) {
        if (e.region)
            regionsSet.add(e.region);
        if (e.country)
            regionsSet.add(e.country);
        if (e.orgId && e.orgName)
            organizersMap.set(e.orgId, e.orgName);
        const text = (e.name + " " + (e.description || "")).toLowerCase();
        for (const l of LANGUAGES) {
            if (text.includes(l.toLowerCase()))
                languagesSet.add(l);
        }
    }
    res.json({
        languages: Array.from(languagesSet).sort(),
        regions: Array.from(regionsSet).sort(),
        organizers: Array.from(organizersMap.entries()).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
    });
});
// GET /api/events — list events (with optional filters)
exports.eventsRouter.get("/", auth_1.optionalAuth, async (req, res) => {
    const { q, cityId, status, page = "1", pageSize = "20", language, cost, region, organizerId } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);
    let query = db_1.db.select({ event: schema_1.events, org: { id: schema_1.organizations.id, name: schema_1.organizations.name, slug: schema_1.organizations.slug } })
        .from(schema_1.events)
        .innerJoin(schema_1.organizations, (0, drizzle_orm_1.eq)(schema_1.events.organizationId, schema_1.organizations.id))
        .leftJoin(schema_1.cities, (0, drizzle_orm_1.eq)(schema_1.events.cityId, schema_1.cities.id))
        .$dynamic();
    // Public filter for unauthenticated
    if (!req.user) {
        query = query.where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.events.visibility, "public"), (0, drizzle_orm_1.inArray)(schema_1.events.status, ["open", "published"])));
    }
    if (q)
        query = query.where((0, drizzle_orm_1.ilike)(schema_1.events.name, `%${q}%`));
    if (cityId)
        query = query.where((0, drizzle_orm_1.eq)(schema_1.events.cityId, cityId));
    if (status)
        query = query.where((0, drizzle_orm_1.eq)(schema_1.events.status, status));
    if (organizerId)
        query = query.where((0, drizzle_orm_1.eq)(schema_1.events.organizationId, organizerId));
    if (cost === "free")
        query = query.where((0, drizzle_orm_1.eq)(schema_1.events.requiresTicket, false));
    if (cost === "paid")
        query = query.where((0, drizzle_orm_1.eq)(schema_1.events.requiresTicket, true));
    if (region) {
        query = query.where((0, drizzle_orm_1.or)((0, drizzle_orm_1.ilike)(schema_1.cities.name, `%${region}%`), (0, drizzle_orm_1.ilike)(schema_1.cities.country, `%${region}%`)));
    }
    if (language) {
        query = query.where((0, drizzle_orm_1.or)((0, drizzle_orm_1.ilike)(schema_1.events.name, `%${language}%`), (0, drizzle_orm_1.ilike)(schema_1.events.description, `%${language}%`)));
    }
    const rows = await query.orderBy((0, drizzle_orm_1.desc)(schema_1.events.startAt)).limit(parseInt(pageSize)).offset(offset);
    res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});
// POST /api/events — create event
exports.eventsRouter.post("/", auth_1.requireAuth, async (req, res) => {
    const body = createEventSchema.parse(req.body);
    await ensureOrgOwnerOrStaff(body.organizationId, req.user.id);
    const baseSlug = makeSlug(body.name);
    // Ensure unique slug within org
    const [existing] = await db_1.db.select({ id: schema_1.events.id })
        .from(schema_1.events).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.events.organizationId, body.organizationId), (0, drizzle_orm_1.eq)(schema_1.events.slug, baseSlug))).limit(1);
    const slug = existing ? makeSlug(body.name, Date.now().toString().slice(-5)) : baseSlug;
    const [event] = await db_1.db.insert(schema_1.events).values({
        ...body,
        slug,
        status: "draft",
        startAt: new Date(body.startAt),
        endAt: new Date(body.endAt),
        rsvpBefore: body.rsvpBefore ? new Date(body.rsvpBefore) : undefined,
        applyBefore: body.applyBefore ? new Date(body.applyBefore) : undefined,
        checkInStartsAt: body.checkInStartsAt ? new Date(body.checkInStartsAt) : undefined,
        checkInEndsAt: body.checkInEndsAt ? new Date(body.checkInEndsAt) : undefined,
    }).returning();
    res.status(201).json(event);
});
// GET /api/events/:orgSlug/:eventSlug — event detail
exports.eventsRouter.get("/:orgSlug/:eventSlug", auth_1.optionalAuth, async (req, res) => {
    const { orgSlug, eventSlug } = req.params;
    const [row] = await db_1.db
        .select({ event: schema_1.events, org: schema_1.organizations })
        .from(schema_1.events)
        .innerJoin(schema_1.organizations, (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.events.organizationId, schema_1.organizations.id), (0, drizzle_orm_1.eq)(schema_1.organizations.slug, orgSlug)))
        .where((0, drizzle_orm_1.eq)(schema_1.events.slug, eventSlug))
        .limit(1);
    if (!row)
        throw new errorHandler_1.NotFoundError("Event");
    // Visibility check
    if (row.event.visibility !== "public" && !req.user)
        throw new errorHandler_1.ForbiddenError("Authentication required to view this event");
    res.json({ ...row.event, organization: row.org });
});
// PATCH /api/events/:id — update event
exports.eventsRouter.patch("/:id", auth_1.requireAuth, async (req, res) => {
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    await ensureOrgOwnerOrStaff(event.organizationId, req.user.id);
    const updateSchema = createEventSchema.partial();
    const body = updateSchema.parse(req.body);
    const [updated] = await db_1.db.update(schema_1.events)
        .set({ ...body, updatedAt: new Date() })
        .where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id))
        .returning();
    res.json(updated);
});
// DELETE /api/events/:id
exports.eventsRouter.delete("/:id", auth_1.requireAuth, async (req, res) => {
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    await ensureOrgOwnerOrStaff(event.organizationId, req.user.id);
    await db_1.db.delete(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id));
    res.json({ message: "Event deleted" });
});
// POST /api/events/:id/publish
exports.eventsRouter.post("/:id/publish", auth_1.requireAuth, async (req, res) => {
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    await ensureOrgOwnerOrStaff(event.organizationId, req.user.id);
    const [updated] = await db_1.db.update(schema_1.events).set({ status: "open", updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).returning();
    res.json(updated);
});
// ─── RSVPs ───────────────────────────────────────────────────────────────────
exports.eventsRouter.post("/:id/rsvp", auth_1.requireAuth, async (req, res) => {
    const source = req.body.source || "direct";
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    if (event.requiresTicket)
        throw new errorHandler_1.AppError(400, "This event requires a ticket, not an RSVP");
    const [existing] = await db_1.db.select().from(schema_1.eventRsvps).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.eventRsvps.eventId, req.params.id), (0, drizzle_orm_1.eq)(schema_1.eventRsvps.userId, req.user.id))).limit(1);
    if (existing) {
        const [updated] = await db_1.db.update(schema_1.eventRsvps).set({ status: "yes", updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.eventRsvps.id, existing.id)).returning();
        return res.json(updated);
    }
    const [rsvp] = await db_1.db.insert(schema_1.eventRsvps).values({ eventId: req.params.id, userId: req.user.id, status: "yes", source }).returning();
    res.status(201).json(rsvp);
});
exports.eventsRouter.delete("/:id/rsvp", auth_1.requireAuth, async (req, res) => {
    await db_1.db.delete(schema_1.eventRsvps).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.eventRsvps.eventId, req.params.id), (0, drizzle_orm_1.eq)(schema_1.eventRsvps.userId, req.user.id)));
    res.json({ message: "RSVP cancelled" });
});
// ─── Waitlist ─────────────────────────────────────────────────────────────────
exports.eventsRouter.post("/:id/waitlist", auth_1.requireAuth, async (req, res) => {
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    if (!event.waitlistOpen)
        throw new errorHandler_1.AppError(400, "Waitlist is not open for this event");
    const [entry] = await db_1.db.insert(schema_1.eventWaitlist).values({ eventId: req.params.id, userId: req.user.id })
        .onConflictDoNothing().returning();
    res.status(201).json(entry || { message: "Already on waitlist" });
});
exports.eventsRouter.delete("/:id/waitlist", auth_1.requireAuth, async (req, res) => {
    await db_1.db.delete(schema_1.eventWaitlist).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.eventWaitlist.eventId, req.params.id), (0, drizzle_orm_1.eq)(schema_1.eventWaitlist.userId, req.user.id)));
    res.json({ message: "Removed from waitlist" });
});
// ─── Announcements ────────────────────────────────────────────────────────────
exports.eventsRouter.get("/:id/announcements", auth_1.optionalAuth, async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.announcements).where((0, drizzle_orm_1.eq)(schema_1.announcements.eventId, req.params.id)).orderBy((0, drizzle_orm_1.desc)(schema_1.announcements.createdAt));
    res.json(rows);
});
exports.eventsRouter.post("/:id/announcements", auth_1.requireAuth, async (req, res) => {
    const { title, body: bodyText } = zod_1.z.object({ title: zod_1.z.string().min(1), body: zod_1.z.string().min(1) }).parse(req.body);
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, req.params.id)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    await ensureOrgOwnerOrStaff(event.organizationId, req.user.id);
    const [ann] = await db_1.db.insert(schema_1.announcements).values({ eventId: req.params.id, title, body: bodyText }).returning();
    res.status(201).json(ann);
});
//# sourceMappingURL=routes.js.map