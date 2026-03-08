import { Router, Request, Response } from "express";
import multer from "multer";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import sharp from "sharp";
import { db } from "../../db";
import {
  users, foodItems, dietaryRestrictions, dietaryPreferences, userDietaryPreferences, userDataExports
} from "../../db/schema";
import { requireAuth, loadUser } from "../../middleware/auth";
import { AppError, NotFoundError, ConflictError } from "../../middleware/errorHandler";
import { uploadFile, deleteFile, getPublicUrl } from "../../utils/storage";

export const accountsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const updateProfileSchema = z.object({
  preferredName: z.string().max(255).optional(),
  pronouns: z.string().max(100).optional(),
  bio: z.string().max(500).optional(),
  language: z.enum(["en", "de", "it"]).optional(),
  firstName: z.string().max(150).optional(),
  lastName: z.string().max(150).optional(),
  phoneNumber: z.string().max(20).nullable().optional(),
  currentLocation: z.string().max(255).nullable().optional(),
  nativeLanguage: z.string().max(50).nullable().optional(),
  interestedLanguage: z.string().max(50).nullable().optional(),
});

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function formatUser(user: typeof users.$inferSelect) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    preferredName: user.preferredName,
    pronouns: user.pronouns,
    bio: user.bio,
    profilePicture: user.profilePicture ? getPublicUrl(user.profilePicture) : null,
    profilePictureThumbnail: user.profilePictureThumbnail ? getPublicUrl(user.profilePictureThumbnail) : null,
    language: user.language,
    emailVerified: user.emailVerified,
    totpActive: user.totpActive,
    isStaff: user.isStaff,
    isSuperuser: user.isSuperuser,
    dateJoined: user.dateJoined,
    currentLocation: user.currentLocation,
    nativeLanguage: user.nativeLanguage,
    interestedLanguage: user.interestedLanguage,
  };
}

// GET /api/accounts/me
accountsRouter.get("/me", requireAuth, loadUser, async (req: Request, res: Response) => {
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
  if (!user) throw new NotFoundError("User");
  res.json(formatUser(user));
});

// PATCH /api/accounts/me
accountsRouter.patch("/me", requireAuth, async (req: Request, res: Response) => {
  const body = updateProfileSchema.parse(req.body);
  const [updated] = await db
    .update(users)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(users.id, req.user!.id))
    .returning();
  res.json(formatUser(updated));
});

// POST /api/accounts/me/profile-picture
accountsRouter.post("/me/profile-picture", requireAuth, upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) throw new AppError(400, "No file uploaded");
  if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) throw new AppError(400, "Invalid image type");

  const userId = req.user!.id;
  const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

  // Generate thumbnail (150x150) and preview (400x400)
  const thumbnail = await sharp(req.file.buffer).resize(150, 150, { fit: "cover" }).webp().toBuffer();
  const preview = await sharp(req.file.buffer).resize(400, 400, { fit: "cover" }).webp().toBuffer();

  // Upload all three
  const [mainKey, thumbKey, previewKey] = await Promise.all([
    uploadFile(req.file.buffer, req.file.mimetype, `profile-pictures/${userId}`, "original.webp"),
    uploadFile(thumbnail, "image/webp", `profile-pictures/${userId}`, "thumbnail.webp"),
    uploadFile(preview, "image/webp", `profile-pictures/${userId}`, "preview.webp"),
  ]);

  // Delete old files if they exist
  if (existing?.profilePicture) deleteFile(existing.profilePicture).catch(() => {});

  const [updated] = await db
    .update(users)
    .set({ profilePicture: mainKey, profilePictureThumbnail: thumbKey, profilePicturePreview: previewKey, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  res.json({ profilePicture: getPublicUrl(mainKey), profilePictureThumbnail: getPublicUrl(thumbKey) });
});

// DELETE /api/accounts/me/profile-picture
accountsRouter.delete("/me/profile-picture", requireAuth, async (req: Request, res: Response) => {
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
  if (user?.profilePicture) await deleteFile(user.profilePicture);
  if (user?.profilePictureThumbnail) await deleteFile(user.profilePictureThumbnail);
  await db.update(users).set({ profilePicture: null, profilePictureThumbnail: null, profilePicturePreview: null, updatedAt: new Date() }).where(eq(users.id, req.user!.id));
  res.json({ message: "Profile picture removed" });
});

// POST /api/accounts/me/export — request GDPR data export
accountsRouter.post("/me/export", requireAuth, async (req: Request, res: Response) => {
  const [existing] = await db.select().from(userDataExports).where(eq(userDataExports.userId, req.user!.id)).limit(1);
  if (existing && existing.status === "PENDING") throw new ConflictError("Export already in progress");
  await db.insert(userDataExports).values({ userId: req.user!.id, status: "PENDING" });
  res.json({ message: "Data export requested. You will receive an email when it is ready." });
});

// ─── Dietary: Restrictions ───────────────────────────────────────────────────

// GET /api/accounts/dietary/restrictions
accountsRouter.get("/dietary/restrictions", requireAuth, async (req: Request, res: Response) => {
  const rows = await db
    .select({ restriction: dietaryRestrictions, foodItem: foodItems })
    .from(dietaryRestrictions)
    .innerJoin(foodItems, eq(dietaryRestrictions.foodItemId, foodItems.id))
    .where(eq(dietaryRestrictions.userId, req.user!.id));
  res.json(rows.map((r) => ({ ...r.restriction, foodItem: r.foodItem })));
});

// POST /api/accounts/dietary/restrictions
accountsRouter.post("/dietary/restrictions", requireAuth, async (req: Request, res: Response) => {
  const schema = z.object({
    foodItemName: z.string().min(1).max(255),
    restrictionType: z.enum(["dislike", "intolerant", "allergy", "severe_allergy"]),
    notes: z.string().max(500).optional(),
    isPublic: z.boolean().optional(),
  });
  const body = schema.parse(req.body);

  // Get or create food item
  let [foodItem] = await db.select().from(foodItems).where(eq(foodItems.name, body.foodItemName)).limit(1);
  if (!foodItem) {
    [foodItem] = await db.insert(foodItems).values({ name: body.foodItemName }).returning();
  }

  const [restriction] = await db
    .insert(dietaryRestrictions)
    .values({ userId: req.user!.id, foodItemId: foodItem.id, restrictionType: body.restrictionType, notes: body.notes || "", isPublic: body.isPublic ?? false })
    .onConflictDoUpdate({ target: [dietaryRestrictions.userId, dietaryRestrictions.foodItemId], set: { restrictionType: body.restrictionType, notes: body.notes || "" } })
    .returning();

  res.status(201).json({ ...restriction, foodItem });
});

// DELETE /api/accounts/dietary/restrictions/:id
accountsRouter.delete("/dietary/restrictions/:id", requireAuth, async (req: Request, res: Response) => {
  await db.delete(dietaryRestrictions).where(and(eq(dietaryRestrictions.id, req.params.id), eq(dietaryRestrictions.userId, req.user!.id)));
  res.json({ message: "Restriction removed" });
});

// GET /api/accounts/dietary/preferences
accountsRouter.get("/dietary/preferences", requireAuth, async (req: Request, res: Response) => {
  const allPreferences = await db.select().from(dietaryPreferences).orderBy(dietaryPreferences.name);
  const userPrefs = await db.select().from(userDietaryPreferences).where(eq(userDietaryPreferences.userId, req.user!.id));
  const userPrefIds = new Set(userPrefs.map((p) => p.preferenceId));
  res.json(allPreferences.map((p) => ({ ...p, selected: userPrefIds.has(p.id) })));
});

// POST /api/accounts/dietary/preferences
accountsRouter.post("/dietary/preferences", requireAuth, async (req: Request, res: Response) => {
  const { preferenceId, comment, isPublic } = z.object({
    preferenceId: z.string().uuid(),
    comment: z.string().max(500).optional(),
    isPublic: z.boolean().optional(),
  }).parse(req.body);

  const [pref] = await db.select().from(dietaryPreferences).where(eq(dietaryPreferences.id, preferenceId)).limit(1);
  if (!pref) throw new NotFoundError("Dietary preference");

  await db.insert(userDietaryPreferences)
    .values({ userId: req.user!.id, preferenceId, comment: comment || "", isPublic: isPublic ?? false })
    .onConflictDoUpdate({ target: [userDietaryPreferences.userId, userDietaryPreferences.preferenceId], set: { comment: comment || "" } });

  res.status(201).json({ message: "Preference saved" });
});

// DELETE /api/accounts/dietary/preferences/:id
accountsRouter.delete("/dietary/preferences/:id", requireAuth, async (req: Request, res: Response) => {
  await db.delete(userDietaryPreferences).where(and(eq(userDietaryPreferences.id, req.params.id), eq(userDietaryPreferences.userId, req.user!.id)));
  res.json({ message: "Preference removed" });
});
