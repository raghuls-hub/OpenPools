import { Router, Request, Response } from "express";
import { z } from "zod";
import { eq, and, desc, or, ilike, sql, inArray } from "drizzle-orm";
import slugify from "slugify";
import { db } from "../../db";
import {
  events, eventTags, eventInvitations, eventRsvps, eventWaitlist, announcements,
  organizations, organizationMembers, cities, venues, eventSeries, userSearchHistory
} from "../../db/schema";
import { requireAuth, optionalAuth, loadUser } from "../../middleware/auth";
import { AppError, NotFoundError, ForbiddenError } from "../../middleware/errorHandler";
import { getRecommendedEventsForUser } from "./recommendations";

export const eventsRouter = Router();

function makeSlug(name: string, suffix?: string): string {
  return slugify(name, { lower: true, strict: true }) + (suffix ? `-${suffix}` : "");
}

const createEventSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  visibility: z.enum(["public", "private", "members_only"]).default("private"),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  maxAttendees: z.number().int().min(0).default(0),
  requiresTicket: z.boolean().default(true),
  requiresFullProfile: z.boolean().default(false),
  venueId: z.string().uuid().optional(),
  cityId: z.string().uuid().optional(),
  address: z.string().max(500).optional(),
  addressVisibility: z.enum(["public", "private", "members_only", "staff_only", "attendees_only"]).default("public"),
  waitlistOpen: z.boolean().default(false),
  potluckOpen: z.boolean().default(false),
  acceptInvitationRequests: z.boolean().default(false),
  rsvpBefore: z.coerce.date().optional(),
  applyBefore: z.coerce.date().optional(),
  checkInStartsAt: z.coerce.date().optional(),
  checkInEndsAt: z.coerce.date().optional(),
  maxTicketsPerUser: z.number().int().min(1).default(1),
  eventSeriesId: z.string().uuid().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
});

async function ensureOrgOwnerOrStaff(orgId: string, userId: string): Promise<void> {
  const [org] = await db.select({ ownerId: organizations.ownerId })
    .from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org) throw new NotFoundError("Organization");
  if (org.ownerId === userId) return;
  const [staff] = await db.select({ id: organizationMembers.id })
    .from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, orgId), eq(organizationMembers.userId, userId), eq(organizationMembers.role, "staff")))
    .limit(1);
  if (!staff) throw new ForbiddenError("You must be an organization owner or staff to perform this action");
}

// GET /api/events/recommendations
eventsRouter.get("/recommendations", requireAuth, async (req: Request, res: Response) => {
  const user = req.user as any;
  const language = user.language || "en";
  const results = await getRecommendedEventsForUser(user.id, language, user.currentLocation, user.nativeLanguage, user.interestedLanguage);
  res.json({ results });
});

// POST /api/events/track-search
eventsRouter.post("/track-search", optionalAuth, async (req: Request, res: Response) => {
  if (!req.user) return res.json({ message: "Guest search not tracked" });
  const { q } = z.object({ q: z.string().min(1) }).parse(req.body);
  await db.insert(userSearchHistory).values({
    userId: req.user.id,
    query: q,
  });
  res.status(201).json({ success: true });
});

// GET /api/events/filters
eventsRouter.get("/filters", optionalAuth, async (req: Request, res: Response) => {
  const allEvents = await db.select({
    name: events.name,
    description: events.description,
    orgId: organizations.id,
    orgName: organizations.name,
    region: cities.name,
    country: cities.country
  })
  .from(events)
  .leftJoin(organizations, eq(events.organizationId, organizations.id))
  .leftJoin(cities, eq(events.cityId, cities.id))
  .where(and(eq(events.visibility, "public"), inArray(events.status, ["open", "published"])));

  const LANGUAGES = ["Hindi", "Tamil", "Telugu", "English", "Spanish", "French", "German", "Japanese", "Korean", "Mandarin", "Italian", "Arabic", "Russian", "Portuguese"];
  
  const languagesSet = new Set<string>();
  const regionsSet = new Set<string>();
  const organizersMap = new Map<string, string>();

  for(const e of allEvents) {
     if (e.region) regionsSet.add(e.region);
     if (e.country) regionsSet.add(e.country);
     if (e.orgId && e.orgName) organizersMap.set(e.orgId, e.orgName);
     
     const text = (e.name + " " + (e.description || "")).toLowerCase();
     for(const l of LANGUAGES) {
       if (text.includes(l.toLowerCase())) languagesSet.add(l);
     }
  }

  res.json({
    languages: Array.from(languagesSet).sort(),
    regions: Array.from(regionsSet).sort(),
    organizers: Array.from(organizersMap.entries()).map(([id, name]) => ({ id, name })).sort((a,b) => a.name.localeCompare(b.name))
  });
});

// GET /api/events — list events (with optional filters)
eventsRouter.get("/", optionalAuth, async (req: Request, res: Response) => {
  const { q, cityId, status, page = "1", pageSize = "20", language, cost, region, organizerId } = req.query as Record<string, string>;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);

  let query = db.select({ event: events, org: { id: organizations.id, name: organizations.name, slug: organizations.slug } })
    .from(events)
    .innerJoin(organizations, eq(events.organizationId, organizations.id))
    .leftJoin(cities, eq(events.cityId, cities.id))
    .$dynamic();

  // Public filter for unauthenticated
  if (!req.user) {
    query = query.where(and(eq(events.visibility, "public"), inArray(events.status, ["open", "published"])));
  }
  if (q) query = query.where(ilike(events.name, `%${q}%`));
  if (cityId) query = query.where(eq(events.cityId, cityId));
  if (status) query = query.where(eq(events.status, status));
  if (organizerId) query = query.where(eq(events.organizationId, organizerId));
  if (cost === "free") query = query.where(eq(events.requiresTicket, false));
  if (cost === "paid") query = query.where(eq(events.requiresTicket, true));
  if (region) {
    query = query.where(or(ilike(cities.name, `%${region}%`), ilike(cities.country, `%${region}%`)));
  }
  if (language) {
    query = query.where(or(ilike(events.name, `%${language}%`), ilike(events.description, `%${language}%`)));
  }

  const rows = await query.orderBy(desc(events.startAt)).limit(parseInt(pageSize)).offset(offset);
  res.json({ results: rows, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// POST /api/events — create event
eventsRouter.post("/", requireAuth, async (req: Request, res: Response) => {
  const body = createEventSchema.parse(req.body);
  await ensureOrgOwnerOrStaff(body.organizationId, req.user!.id);

  const baseSlug = makeSlug(body.name);
  // Ensure unique slug within org
  const [existing] = await db.select({ id: events.id })
    .from(events).where(and(eq(events.organizationId, body.organizationId), eq(events.slug, baseSlug))).limit(1);
  const slug = existing ? makeSlug(body.name, Date.now().toString().slice(-5)) : baseSlug;

  const [event] = await db.insert(events).values({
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
eventsRouter.get("/:orgSlug/:eventSlug", optionalAuth, async (req: Request, res: Response) => {
  const { orgSlug, eventSlug } = req.params;
  const [row] = await db
    .select({ event: events, org: organizations })
    .from(events)
    .innerJoin(organizations, and(eq(events.organizationId, organizations.id), eq(organizations.slug, orgSlug)))
    .where(eq(events.slug, eventSlug))
    .limit(1);
  if (!row) throw new NotFoundError("Event");
  // Visibility check
  if (row.event.visibility !== "public" && !req.user) throw new ForbiddenError("Authentication required to view this event");
  res.json({ ...row.event, organization: row.org });
});

// PATCH /api/events/:id — update event
eventsRouter.patch("/:id", requireAuth, async (req: Request, res: Response) => {
  const [event] = await db.select().from(events).where(eq(events.id, req.params.id)).limit(1);
  if (!event) throw new NotFoundError("Event");
  await ensureOrgOwnerOrStaff(event.organizationId, req.user!.id);

  const updateSchema = createEventSchema.partial();
  const body = updateSchema.parse(req.body);
  const [updated] = await db.update(events)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(events.id, req.params.id))
    .returning();
  res.json(updated);
});

// DELETE /api/events/:id
eventsRouter.delete("/:id", requireAuth, async (req: Request, res: Response) => {
  const [event] = await db.select().from(events).where(eq(events.id, req.params.id)).limit(1);
  if (!event) throw new NotFoundError("Event");
  await ensureOrgOwnerOrStaff(event.organizationId, req.user!.id);
  await db.delete(events).where(eq(events.id, req.params.id));
  res.json({ message: "Event deleted" });
});

// POST /api/events/:id/publish
eventsRouter.post("/:id/publish", requireAuth, async (req: Request, res: Response) => {
  const [event] = await db.select().from(events).where(eq(events.id, req.params.id)).limit(1);
  if (!event) throw new NotFoundError("Event");
  await ensureOrgOwnerOrStaff(event.organizationId, req.user!.id);
  const [updated] = await db.update(events).set({ status: "open", updatedAt: new Date() }).where(eq(events.id, req.params.id)).returning();
  res.json(updated);
});

// ─── RSVPs ───────────────────────────────────────────────────────────────────
eventsRouter.post("/:id/rsvp", requireAuth, async (req: Request, res: Response) => {
  const source = req.body.source || "direct";
  const [event] = await db.select().from(events).where(eq(events.id, req.params.id)).limit(1);
  if (!event) throw new NotFoundError("Event");
  if (event.requiresTicket) throw new AppError(400, "This event requires a ticket, not an RSVP");

  const [existing] = await db.select().from(eventRsvps).where(and(eq(eventRsvps.eventId, req.params.id), eq(eventRsvps.userId, req.user!.id))).limit(1);
  if (existing) {
    const [updated] = await db.update(eventRsvps).set({ status: "yes", updatedAt: new Date() }).where(eq(eventRsvps.id, existing.id)).returning();
    return res.json(updated);
  }
  const [rsvp] = await db.insert(eventRsvps).values({ eventId: req.params.id, userId: req.user!.id, status: "yes", source }).returning();
  res.status(201).json(rsvp);
});

eventsRouter.delete("/:id/rsvp", requireAuth, async (req: Request, res: Response) => {
  await db.delete(eventRsvps).where(and(eq(eventRsvps.eventId, req.params.id), eq(eventRsvps.userId, req.user!.id)));
  res.json({ message: "RSVP cancelled" });
});

// ─── Waitlist ─────────────────────────────────────────────────────────────────
eventsRouter.post("/:id/waitlist", requireAuth, async (req: Request, res: Response) => {
  const [event] = await db.select().from(events).where(eq(events.id, req.params.id)).limit(1);
  if (!event) throw new NotFoundError("Event");
  if (!event.waitlistOpen) throw new AppError(400, "Waitlist is not open for this event");
  const [entry] = await db.insert(eventWaitlist).values({ eventId: req.params.id, userId: req.user!.id })
    .onConflictDoNothing().returning();
  res.status(201).json(entry || { message: "Already on waitlist" });
});

eventsRouter.delete("/:id/waitlist", requireAuth, async (req: Request, res: Response) => {
  await db.delete(eventWaitlist).where(and(eq(eventWaitlist.eventId, req.params.id), eq(eventWaitlist.userId, req.user!.id)));
  res.json({ message: "Removed from waitlist" });
});

// ─── Announcements ────────────────────────────────────────────────────────────
eventsRouter.get("/:id/announcements", optionalAuth, async (req: Request, res: Response) => {
  const rows = await db.select().from(announcements).where(eq(announcements.eventId, req.params.id)).orderBy(desc(announcements.createdAt));
  res.json(rows);
});

eventsRouter.post("/:id/announcements", requireAuth, async (req: Request, res: Response) => {
  const { title, body: bodyText } = z.object({ title: z.string().min(1), body: z.string().min(1) }).parse(req.body);
  const [event] = await db.select().from(events).where(eq(events.id, req.params.id)).limit(1);
  if (!event) throw new NotFoundError("Event");
  await ensureOrgOwnerOrStaff(event.organizationId, req.user!.id);
  const [ann] = await db.insert(announcements).values({ eventId: req.params.id, title, body: bodyText }).returning();
  res.status(201).json(ann);
});
