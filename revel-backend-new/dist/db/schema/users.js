"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userDataExports = exports.globalBans = exports.impersonationLogs = exports.refreshTokens = exports.otpTokens = exports.userDietaryPreferences = exports.dietaryPreferences = exports.dietaryRestrictions = exports.foodItems = exports.users = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
exports.users = (0, pg_core_1.pgTable)("users", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    username: (0, pg_core_1.varchar)("username", { length: 150 }).notNull().unique(),
    email: (0, pg_core_1.varchar)("email", { length: 254 }).notNull().unique(),
    emailVerified: (0, pg_core_1.boolean)("email_verified").notNull().default(false),
    password: (0, pg_core_1.varchar)("password", { length: 128 }).notNull().default(""),
    firstName: (0, pg_core_1.varchar)("first_name", { length: 150 }).notNull().default(""),
    lastName: (0, pg_core_1.varchar)("last_name", { length: 150 }).notNull().default(""),
    preferredName: (0, pg_core_1.varchar)("preferred_name", { length: 255 }).notNull().default(""),
    pronouns: (0, pg_core_1.varchar)("pronouns", { length: 100 }).notNull().default(""),
    phoneNumber: (0, pg_core_1.varchar)("phone_number", { length: 20 }).unique(),
    bio: (0, pg_core_1.text)("bio").notNull().default(""),
    profilePicture: (0, pg_core_1.varchar)("profile_picture", { length: 500 }),
    profilePictureThumbnail: (0, pg_core_1.varchar)("profile_picture_thumbnail", { length: 500 }),
    profilePicturePreview: (0, pg_core_1.varchar)("profile_picture_preview", { length: 500 }),
    totpSecret: (0, pg_core_1.varchar)("totp_secret", { length: 255 }).notNull().default(""),
    totpActive: (0, pg_core_1.boolean)("totp_active").notNull().default(false),
    language: (0, pg_core_1.varchar)("language", { length: 7 }).notNull().default("en"),
    currentLocation: (0, pg_core_1.varchar)("current_location", { length: 255 }),
    nativeLanguage: (0, pg_core_1.varchar)("native_language", { length: 50 }),
    interestedLanguage: (0, pg_core_1.varchar)("interested_language", { length: 50 }),
    guest: (0, pg_core_1.boolean)("guest").notNull().default(false),
    isActive: (0, pg_core_1.boolean)("is_active").notNull().default(true),
    isStaff: (0, pg_core_1.boolean)("is_staff").notNull().default(false),
    isSuperuser: (0, pg_core_1.boolean)("is_superuser").notNull().default(false),
    googleId: (0, pg_core_1.varchar)("google_id", { length: 255 }).unique(),
    telegramUsername: (0, pg_core_1.varchar)("telegram_username", { length: 255 }).unique(),
    dateJoined: (0, pg_core_1.timestamp)("date_joined", { withTimezone: true }).notNull().defaultNow(),
    lastLogin: (0, pg_core_1.timestamp)("last_login", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.index)("user_email_verified_idx").on(t.emailVerified, t.isActive, t.guest),
    (0, pg_core_1.index)("user_preferred_name_idx").on(t.preferredName),
]);
exports.foodItems = (0, pg_core_1.pgTable)("food_items", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull().unique(),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.dietaryRestrictions = (0, pg_core_1.pgTable)("dietary_restrictions", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    foodItemId: (0, pg_core_1.uuid)("food_item_id").notNull().references(() => exports.foodItems.id, { onDelete: "cascade" }),
    restrictionType: (0, pg_core_1.varchar)("restriction_type", { length: 20 }).notNull(),
    notes: (0, pg_core_1.text)("notes").notNull().default(""),
    isPublic: (0, pg_core_1.boolean)("is_public").notNull().default(false),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.uniqueIndex)("unique_user_food_item_restriction").on(t.userId, t.foodItemId),
    (0, pg_core_1.index)("dietary_restriction_user_public_idx").on(t.userId, t.isPublic),
]);
exports.dietaryPreferences = (0, pg_core_1.pgTable)("dietary_preferences", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    name: (0, pg_core_1.varchar)("name", { length: 100 }).notNull().unique(),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.userDietaryPreferences = (0, pg_core_1.pgTable)("user_dietary_preferences", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    preferenceId: (0, pg_core_1.uuid)("preference_id").notNull().references(() => exports.dietaryPreferences.id, { onDelete: "cascade" }),
    comment: (0, pg_core_1.text)("comment").notNull().default(""),
    isPublic: (0, pg_core_1.boolean)("is_public").notNull().default(false),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_user_dietary_preference").on(t.userId, t.preferenceId)]);
exports.otpTokens = (0, pg_core_1.pgTable)("otp_tokens", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    token: (0, pg_core_1.varchar)("token", { length: 10 }).notNull(),
    purpose: (0, pg_core_1.varchar)("purpose", { length: 50 }).notNull(),
    expiresAt: (0, pg_core_1.timestamp)("expires_at", { withTimezone: true }).notNull(),
    usedAt: (0, pg_core_1.timestamp)("used_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.index)("otp_token_user_purpose_idx").on(t.userId, t.purpose)]);
exports.refreshTokens = (0, pg_core_1.pgTable)("refresh_tokens", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    token: (0, pg_core_1.text)("token").notNull().unique(),
    expiresAt: (0, pg_core_1.timestamp)("expires_at", { withTimezone: true }).notNull(),
    revokedAt: (0, pg_core_1.timestamp)("revoked_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.impersonationLogs = (0, pg_core_1.pgTable)("impersonation_logs", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    adminUserId: (0, pg_core_1.uuid)("admin_user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    targetUserId: (0, pg_core_1.uuid)("target_user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    ipAddress: (0, pg_core_1.varchar)("ip_address", { length: 45 }),
    userAgent: (0, pg_core_1.text)("user_agent").notNull().default(""),
    tokenJti: (0, pg_core_1.varchar)("token_jti", { length: 64 }).notNull().unique(),
    redeemedAt: (0, pg_core_1.timestamp)("redeemed_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.globalBans = (0, pg_core_1.pgTable)("global_bans", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    banType: (0, pg_core_1.varchar)("ban_type", { length: 20 }).notNull(),
    value: (0, pg_core_1.varchar)("value", { length: 255 }).notNull(),
    normalizedValue: (0, pg_core_1.varchar)("normalized_value", { length: 255 }).notNull(),
    userId: (0, pg_core_1.uuid)("user_id").references(() => exports.users.id, { onDelete: "set null" }),
    createdById: (0, pg_core_1.uuid)("created_by_id").references(() => exports.users.id, { onDelete: "set null" }),
    reason: (0, pg_core_1.text)("reason").notNull().default(""),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_global_ban").on(t.banType, t.normalizedValue)]);
exports.userDataExports = (0, pg_core_1.pgTable)("user_data_exports", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => exports.users.id, { onDelete: "cascade" }),
    file: (0, pg_core_1.varchar)("file", { length: 500 }),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("PENDING"),
    errorMessage: (0, pg_core_1.text)("error_message"),
    completedAt: (0, pg_core_1.timestamp)("completed_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
//# sourceMappingURL=users.js.map