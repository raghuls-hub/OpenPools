"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.accountsRouter = void 0;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const sharp_1 = __importDefault(require("sharp"));
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
const storage_1 = require("../../utils/storage");
exports.accountsRouter = (0, express_1.Router)();
const upload = (0, multer_1.default)({ storage: multer_1.default.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const updateProfileSchema = zod_1.z.object({
    preferredName: zod_1.z.string().max(255).optional(),
    pronouns: zod_1.z.string().max(100).optional(),
    bio: zod_1.z.string().max(500).optional(),
    language: zod_1.z.enum(["en", "de", "it"]).optional(),
    firstName: zod_1.z.string().max(150).optional(),
    lastName: zod_1.z.string().max(150).optional(),
    phoneNumber: zod_1.z.string().max(20).nullable().optional(),
    currentLocation: zod_1.z.string().max(255).nullable().optional(),
    nativeLanguage: zod_1.z.string().max(50).nullable().optional(),
    interestedLanguage: zod_1.z.string().max(50).nullable().optional(),
});
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
function formatUser(user) {
    return {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        preferredName: user.preferredName,
        pronouns: user.pronouns,
        bio: user.bio,
        profilePicture: user.profilePicture ? (0, storage_1.getPublicUrl)(user.profilePicture) : null,
        profilePictureThumbnail: user.profilePictureThumbnail ? (0, storage_1.getPublicUrl)(user.profilePictureThumbnail) : null,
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
exports.accountsRouter.get("/me", auth_1.requireAuth, auth_1.loadUser, async (req, res) => {
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id)).limit(1);
    if (!user)
        throw new errorHandler_1.NotFoundError("User");
    res.json(formatUser(user));
});
// PATCH /api/accounts/me
exports.accountsRouter.patch("/me", auth_1.requireAuth, async (req, res) => {
    const body = updateProfileSchema.parse(req.body);
    const [updated] = await db_1.db
        .update(schema_1.users)
        .set({ ...body, updatedAt: new Date() })
        .where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id))
        .returning();
    res.json(formatUser(updated));
});
// POST /api/accounts/me/profile-picture
exports.accountsRouter.post("/me/profile-picture", auth_1.requireAuth, upload.single("file"), async (req, res) => {
    if (!req.file)
        throw new errorHandler_1.AppError(400, "No file uploaded");
    if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype))
        throw new errorHandler_1.AppError(400, "Invalid image type");
    const userId = req.user.id;
    const [existing] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, userId)).limit(1);
    // Generate thumbnail (150x150) and preview (400x400)
    const thumbnail = await (0, sharp_1.default)(req.file.buffer).resize(150, 150, { fit: "cover" }).webp().toBuffer();
    const preview = await (0, sharp_1.default)(req.file.buffer).resize(400, 400, { fit: "cover" }).webp().toBuffer();
    // Upload all three
    const [mainKey, thumbKey, previewKey] = await Promise.all([
        (0, storage_1.uploadFile)(req.file.buffer, req.file.mimetype, `profile-pictures/${userId}`, "original.webp"),
        (0, storage_1.uploadFile)(thumbnail, "image/webp", `profile-pictures/${userId}`, "thumbnail.webp"),
        (0, storage_1.uploadFile)(preview, "image/webp", `profile-pictures/${userId}`, "preview.webp"),
    ]);
    // Delete old files if they exist
    if (existing?.profilePicture)
        (0, storage_1.deleteFile)(existing.profilePicture).catch(() => { });
    const [updated] = await db_1.db
        .update(schema_1.users)
        .set({ profilePicture: mainKey, profilePictureThumbnail: thumbKey, profilePicturePreview: previewKey, updatedAt: new Date() })
        .where((0, drizzle_orm_1.eq)(schema_1.users.id, userId))
        .returning();
    res.json({ profilePicture: (0, storage_1.getPublicUrl)(mainKey), profilePictureThumbnail: (0, storage_1.getPublicUrl)(thumbKey) });
});
// DELETE /api/accounts/me/profile-picture
exports.accountsRouter.delete("/me/profile-picture", auth_1.requireAuth, async (req, res) => {
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id)).limit(1);
    if (user?.profilePicture)
        await (0, storage_1.deleteFile)(user.profilePicture);
    if (user?.profilePictureThumbnail)
        await (0, storage_1.deleteFile)(user.profilePictureThumbnail);
    await db_1.db.update(schema_1.users).set({ profilePicture: null, profilePictureThumbnail: null, profilePicturePreview: null, updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id));
    res.json({ message: "Profile picture removed" });
});
// POST /api/accounts/me/export — request GDPR data export
exports.accountsRouter.post("/me/export", auth_1.requireAuth, async (req, res) => {
    const [existing] = await db_1.db.select().from(schema_1.userDataExports).where((0, drizzle_orm_1.eq)(schema_1.userDataExports.userId, req.user.id)).limit(1);
    if (existing && existing.status === "PENDING")
        throw new errorHandler_1.ConflictError("Export already in progress");
    await db_1.db.insert(schema_1.userDataExports).values({ userId: req.user.id, status: "PENDING" });
    res.json({ message: "Data export requested. You will receive an email when it is ready." });
});
// ─── Dietary: Restrictions ───────────────────────────────────────────────────
// GET /api/accounts/dietary/restrictions
exports.accountsRouter.get("/dietary/restrictions", auth_1.requireAuth, async (req, res) => {
    const rows = await db_1.db
        .select({ restriction: schema_1.dietaryRestrictions, foodItem: schema_1.foodItems })
        .from(schema_1.dietaryRestrictions)
        .innerJoin(schema_1.foodItems, (0, drizzle_orm_1.eq)(schema_1.dietaryRestrictions.foodItemId, schema_1.foodItems.id))
        .where((0, drizzle_orm_1.eq)(schema_1.dietaryRestrictions.userId, req.user.id));
    res.json(rows.map((r) => ({ ...r.restriction, foodItem: r.foodItem })));
});
// POST /api/accounts/dietary/restrictions
exports.accountsRouter.post("/dietary/restrictions", auth_1.requireAuth, async (req, res) => {
    const schema = zod_1.z.object({
        foodItemName: zod_1.z.string().min(1).max(255),
        restrictionType: zod_1.z.enum(["dislike", "intolerant", "allergy", "severe_allergy"]),
        notes: zod_1.z.string().max(500).optional(),
        isPublic: zod_1.z.boolean().optional(),
    });
    const body = schema.parse(req.body);
    // Get or create food item
    let [foodItem] = await db_1.db.select().from(schema_1.foodItems).where((0, drizzle_orm_1.eq)(schema_1.foodItems.name, body.foodItemName)).limit(1);
    if (!foodItem) {
        [foodItem] = await db_1.db.insert(schema_1.foodItems).values({ name: body.foodItemName }).returning();
    }
    const [restriction] = await db_1.db
        .insert(schema_1.dietaryRestrictions)
        .values({ userId: req.user.id, foodItemId: foodItem.id, restrictionType: body.restrictionType, notes: body.notes || "", isPublic: body.isPublic ?? false })
        .onConflictDoUpdate({ target: [schema_1.dietaryRestrictions.userId, schema_1.dietaryRestrictions.foodItemId], set: { restrictionType: body.restrictionType, notes: body.notes || "" } })
        .returning();
    res.status(201).json({ ...restriction, foodItem });
});
// DELETE /api/accounts/dietary/restrictions/:id
exports.accountsRouter.delete("/dietary/restrictions/:id", auth_1.requireAuth, async (req, res) => {
    await db_1.db.delete(schema_1.dietaryRestrictions).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.dietaryRestrictions.id, req.params.id), (0, drizzle_orm_1.eq)(schema_1.dietaryRestrictions.userId, req.user.id)));
    res.json({ message: "Restriction removed" });
});
// GET /api/accounts/dietary/preferences
exports.accountsRouter.get("/dietary/preferences", auth_1.requireAuth, async (req, res) => {
    const allPreferences = await db_1.db.select().from(schema_1.dietaryPreferences).orderBy(schema_1.dietaryPreferences.name);
    const userPrefs = await db_1.db.select().from(schema_1.userDietaryPreferences).where((0, drizzle_orm_1.eq)(schema_1.userDietaryPreferences.userId, req.user.id));
    const userPrefIds = new Set(userPrefs.map((p) => p.preferenceId));
    res.json(allPreferences.map((p) => ({ ...p, selected: userPrefIds.has(p.id) })));
});
// POST /api/accounts/dietary/preferences
exports.accountsRouter.post("/dietary/preferences", auth_1.requireAuth, async (req, res) => {
    const { preferenceId, comment, isPublic } = zod_1.z.object({
        preferenceId: zod_1.z.string().uuid(),
        comment: zod_1.z.string().max(500).optional(),
        isPublic: zod_1.z.boolean().optional(),
    }).parse(req.body);
    const [pref] = await db_1.db.select().from(schema_1.dietaryPreferences).where((0, drizzle_orm_1.eq)(schema_1.dietaryPreferences.id, preferenceId)).limit(1);
    if (!pref)
        throw new errorHandler_1.NotFoundError("Dietary preference");
    await db_1.db.insert(schema_1.userDietaryPreferences)
        .values({ userId: req.user.id, preferenceId, comment: comment || "", isPublic: isPublic ?? false })
        .onConflictDoUpdate({ target: [schema_1.userDietaryPreferences.userId, schema_1.userDietaryPreferences.preferenceId], set: { comment: comment || "" } });
    res.status(201).json({ message: "Preference saved" });
});
// DELETE /api/accounts/dietary/preferences/:id
exports.accountsRouter.delete("/dietary/preferences/:id", auth_1.requireAuth, async (req, res) => {
    await db_1.db.delete(schema_1.userDietaryPreferences).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.userDietaryPreferences.id, req.params.id), (0, drizzle_orm_1.eq)(schema_1.userDietaryPreferences.userId, req.user.id)));
    res.json({ message: "Preference removed" });
});
//# sourceMappingURL=routes.js.map