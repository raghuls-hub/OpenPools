import { pgTable, uuid, varchar, boolean, text, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: varchar("username", { length: 150 }).notNull().unique(),
    email: varchar("email", { length: 254 }).notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    password: varchar("password", { length: 128 }).notNull().default(""),
    firstName: varchar("first_name", { length: 150 }).notNull().default(""),
    lastName: varchar("last_name", { length: 150 }).notNull().default(""),
    preferredName: varchar("preferred_name", { length: 255 }).notNull().default(""),
    pronouns: varchar("pronouns", { length: 100 }).notNull().default(""),
    phoneNumber: varchar("phone_number", { length: 20 }).unique(),
    bio: text("bio").notNull().default(""),
    profilePicture: varchar("profile_picture", { length: 500 }),
    profilePictureThumbnail: varchar("profile_picture_thumbnail", { length: 500 }),
    profilePicturePreview: varchar("profile_picture_preview", { length: 500 }),
    totpSecret: varchar("totp_secret", { length: 255 }).notNull().default(""),
    totpActive: boolean("totp_active").notNull().default(false),
    language: varchar("language", { length: 7 }).notNull().default("en"),
    currentLocation: varchar("current_location", { length: 255 }),
    nativeLanguage: varchar("native_language", { length: 50 }),
    interestedLanguage: varchar("interested_language", { length: 50 }),
    guest: boolean("guest").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    isStaff: boolean("is_staff").notNull().default(false),
    isSuperuser: boolean("is_superuser").notNull().default(false),
    googleId: varchar("google_id", { length: 255 }).unique(),
    telegramUsername: varchar("telegram_username", { length: 255 }).unique(),
    dateJoined: timestamp("date_joined", { withTimezone: true }).notNull().defaultNow(),
    lastLogin: timestamp("last_login", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("user_email_verified_idx").on(t.emailVerified, t.isActive, t.guest),
    index("user_preferred_name_idx").on(t.preferredName),
  ]
);

export const foodItems = pgTable(
  "food_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const dietaryRestrictions = pgTable(
  "dietary_restrictions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    foodItemId: uuid("food_item_id").notNull().references(() => foodItems.id, { onDelete: "cascade" }),
    restrictionType: varchar("restriction_type", { length: 20 }).notNull(),
    notes: text("notes").notNull().default(""),
    isPublic: boolean("is_public").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("unique_user_food_item_restriction").on(t.userId, t.foodItemId),
    index("dietary_restriction_user_public_idx").on(t.userId, t.isPublic),
  ]
);

export const dietaryPreferences = pgTable(
  "dietary_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const userDietaryPreferences = pgTable(
  "user_dietary_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    preferenceId: uuid("preference_id").notNull().references(() => dietaryPreferences.id, { onDelete: "cascade" }),
    comment: text("comment").notNull().default(""),
    isPublic: boolean("is_public").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_user_dietary_preference").on(t.userId, t.preferenceId)]
);

export const otpTokens = pgTable(
  "otp_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 10 }).notNull(),
    purpose: varchar("purpose", { length: 50 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("otp_token_user_purpose_idx").on(t.userId, t.purpose)]
);

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const impersonationLogs = pgTable(
  "impersonation_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    targetUserId: uuid("target_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent").notNull().default(""),
    tokenJti: varchar("token_jti", { length: 64 }).notNull().unique(),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const globalBans = pgTable(
  "global_bans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    banType: varchar("ban_type", { length: 20 }).notNull(),
    value: varchar("value", { length: 255 }).notNull(),
    normalizedValue: varchar("normalized_value", { length: 255 }).notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    reason: text("reason").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_global_ban").on(t.banType, t.normalizedValue)]
);

export const userDataExports = pgTable(
  "user_data_exports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    file: varchar("file", { length: 500 }),
    status: varchar("status", { length: 20 }).notNull().default("PENDING"),
    errorMessage: text("error_message"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);
