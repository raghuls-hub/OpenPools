import { Router, Request, Response } from "express";
import { z } from "zod";
import { eq, and, desc } from "drizzle-orm";
import multer from "multer";
import sharp from "sharp";
import { db } from "../../db";
import {
  organizations, organizationMembers, organizationStaff, organizationInvitations,
  blacklists, venues, cities, users
} from "../../db/schema";
import { requireAuth, optionalAuth } from "../../middleware/auth";
import { AppError, NotFoundError, ForbiddenError, ConflictError } from "../../middleware/errorHandler";
import { uploadFile, getPublicUrl } from "../../utils/storage";

export const organizationsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

function makeSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const createOrgSchema = z.object({
  name: z.string().min(2).max(255),
  description: z.string().max(2000).optional(),
  website: z.string().url().optional(),
  isPublic: z.boolean().default(true),
  cityId: z.string().uuid().optional(),
});

async function ensureOwnerOrStaff(orgId: string, userId: string): Promise<void> {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org) throw new NotFoundError("Organization");
  if (org.ownerId === userId) return;
  const [staff] = await db.select().from(organizationMembers)
    .where(and(eq(organizationMembers.organizationId, orgId), eq(organizationMembers.userId, userId), eq(organizationMembers.role, "staff"))).limit(1);
  if (!staff) throw new ForbiddenError("Owner or staff access required");
}

// GET /api/organizations
organizationsRouter.get("/", optionalAuth, async (req: Request, res: Response) => {
  const rows = await db.select().from(organizations).where(eq(organizations.isPublic, true)).orderBy(organizations.name);
  res.json(rows);
});

// POST /api/organizations
organizationsRouter.post("/", requireAuth, async (req: Request, res: Response) => {
  const body = createOrgSchema.parse(req.body);
  const baseSlug = makeSlug(body.name);
  const [existing] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, baseSlug)).limit(1);
  const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-5)}` : baseSlug;

  const [org] = await db.insert(organizations).values({ ...body, slug, ownerId: req.user!.id }).returning();
  res.status(201).json(org);
});

// GET /api/organizations/:slug
organizationsRouter.get("/:slug", optionalAuth, async (req: Request, res: Response) => {
  const [org] = await db.select().from(organizations).where(eq(organizations.slug, req.params.slug)).limit(1);
  if (!org) throw new NotFoundError("Organization");
  res.json(org);
});

// PATCH /api/organizations/:id
organizationsRouter.patch("/:id", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  const body = createOrgSchema.partial().parse(req.body);
  const [updated] = await db.update(organizations).set({ ...body, updatedAt: new Date() }).where(eq(organizations.id, req.params.id)).returning();
  res.json(updated);
});

// POST /api/organizations/:id/logo
organizationsRouter.post("/:id/logo", requireAuth, upload.single("file"), async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  if (!req.file) throw new AppError(400, "No file uploaded");
  const processed = await sharp(req.file.buffer).resize(300, 300, { fit: "cover" }).webp().toBuffer();
  const key = await uploadFile(processed, "image/webp", `org-logos/${req.params.id}`, "logo.webp");
  const [updated] = await db.update(organizations).set({ logo: key, updatedAt: new Date() }).where(eq(organizations.id, req.params.id)).returning();
  res.json({ logo: getPublicUrl(key) });
});

// ─── Members ─────────────────────────────────────────────────────────────────
organizationsRouter.get("/:id/members", requireAuth, async (req: Request, res: Response) => {
  const rows = await db
    .select({ member: organizationMembers, user: { id: users.id, username: users.username, preferredName: users.preferredName, email: users.email } })
    .from(organizationMembers)
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(eq(organizationMembers.organizationId, req.params.id));
  res.json(rows);
});

organizationsRouter.post("/:id/members/invite", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  const { userId } = z.object({ userId: z.string().uuid() }).parse(req.body);
  const [inv] = await db.insert(organizationInvitations)
    .values({ organizationId: req.params.id, invitedUserId: userId, invitedById: req.user!.id })
    .onConflictDoNothing().returning();
  res.status(201).json(inv || { message: "Already invited" });
});

organizationsRouter.patch("/:id/members/:userId", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  const { status, role } = z.object({ status: z.string().optional(), role: z.string().optional() }).parse(req.body);
  const [updated] = await db.update(organizationMembers)
    .set({ ...(status && { status }), ...(role && { role }), updatedAt: new Date() })
    .where(and(eq(organizationMembers.organizationId, req.params.id), eq(organizationMembers.userId, req.params.userId)))
    .returning();
  if (!updated) throw new NotFoundError("Member");
  res.json(updated);
});

// Accept invitation
organizationsRouter.post("/invitations/:id/accept", requireAuth, async (req: Request, res: Response) => {
  const [inv] = await db.select().from(organizationInvitations).where(and(eq(organizationInvitations.id, req.params.id), eq(organizationInvitations.invitedUserId, req.user!.id))).limit(1);
  if (!inv) throw new NotFoundError("Invitation");
  if (inv.status !== "pending") throw new AppError(400, "Invitation already processed");

  await db.update(organizationInvitations).set({ status: "accepted", updatedAt: new Date() }).where(eq(organizationInvitations.id, inv.id));
  const [member] = await db.insert(organizationMembers)
    .values({ organizationId: inv.organizationId, userId: req.user!.id, status: "active" }).onConflictDoNothing().returning();
  res.json({ message: "Joined organization", member });
});

// ─── Blacklist ────────────────────────────────────────────────────────────────
organizationsRouter.get("/:id/blacklist", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  const rows = await db.select().from(blacklists).where(eq(blacklists.organizationId, req.params.id));
  res.json(rows);
});

organizationsRouter.post("/:id/blacklist", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  const { userId, reason, isHard } = z.object({ userId: z.string().uuid(), reason: z.string().optional(), isHard: z.boolean().default(false) }).parse(req.body);
  await db.insert(blacklists).values({ organizationId: req.params.id, userId, reason: reason || "", isHard, createdById: req.user!.id }).onConflictDoNothing();
  // Remove from members
  await db.delete(organizationMembers).where(and(eq(organizationMembers.organizationId, req.params.id), eq(organizationMembers.userId, userId)));
  res.status(201).json({ message: "User blacklisted" });
});

organizationsRouter.delete("/:id/blacklist/:userId", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  await db.delete(blacklists).where(and(eq(blacklists.organizationId, req.params.id), eq(blacklists.userId, req.params.userId)));
  res.json({ message: "Blacklist entry removed" });
});

// ─── Venues ───────────────────────────────────────────────────────────────────
organizationsRouter.get("/:id/venues", requireAuth, async (req: Request, res: Response) => {
  const rows = await db.select().from(venues).where(eq(venues.organizationId, req.params.id));
  res.json(rows);
});

organizationsRouter.post("/:id/venues", requireAuth, async (req: Request, res: Response) => {
  await ensureOwnerOrStaff(req.params.id, req.user!.id);
  const body = z.object({ name: z.string().min(1), address: z.string().optional(), capacity: z.number().int().optional(), cityId: z.string().uuid().optional() }).parse(req.body);
  const [venue] = await db.insert(venues).values({ organizationId: req.params.id, ...body, capacity: body.capacity || 0, address: body.address || "" }).returning();
  res.status(201).json(venue);
});
