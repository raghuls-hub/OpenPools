"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.organizationFollows = exports.eventSeries = exports.venues = exports.blacklists = exports.organizationInvitations = exports.organizationStaff = exports.organizationMembers = exports.organizations = exports.tags = exports.cities = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
const users_1 = require("./users");
exports.cities = (0, pg_core_1.pgTable)("cities", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    country: (0, pg_core_1.varchar)("country", { length: 100 }).notNull().default(""),
    countryCode: (0, pg_core_1.varchar)("country_code", { length: 5 }).notNull().default(""),
    latitude: (0, pg_core_1.varchar)("latitude", { length: 30 }).notNull().default("0"),
    longitude: (0, pg_core_1.varchar)("longitude", { length: 30 }).notNull().default("0"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.index)("city_name_idx").on(t.name), (0, pg_core_1.index)("city_country_idx").on(t.countryCode)]);
exports.tags = (0, pg_core_1.pgTable)("tags", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    name: (0, pg_core_1.varchar)("name", { length: 100 }).notNull().unique(),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.organizations = (0, pg_core_1.pgTable)("organizations", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    slug: (0, pg_core_1.varchar)("slug", { length: 255 }).notNull().unique(),
    description: (0, pg_core_1.text)("description").notNull().default(""),
    logo: (0, pg_core_1.varchar)("logo", { length: 500 }),
    cover: (0, pg_core_1.varchar)("cover", { length: 500 }),
    coverThumbnail: (0, pg_core_1.varchar)("cover_thumbnail", { length: 500 }),
    website: (0, pg_core_1.varchar)("website", { length: 255 }).notNull().default(""),
    isPublic: (0, pg_core_1.boolean)("is_public").notNull().default(true),
    ownerId: (0, pg_core_1.uuid)("owner_id").notNull().references(() => users_1.users.id, { onDelete: "restrict" }),
    cityId: (0, pg_core_1.uuid)("city_id").references(() => exports.cities.id, { onDelete: "set null" }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.index)("org_owner_idx").on(t.ownerId), (0, pg_core_1.index)("org_slug_idx").on(t.slug)]);
exports.organizationMembers = (0, pg_core_1.pgTable)("organization_members", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    role: (0, pg_core_1.varchar)("role", { length: 20 }).notNull().default("member"),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("active"),
    joinedAt: (0, pg_core_1.timestamp)("joined_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.uniqueIndex)("unique_org_member").on(t.organizationId, t.userId),
    (0, pg_core_1.index)("org_member_status_idx").on(t.organizationId, t.status),
]);
exports.organizationStaff = (0, pg_core_1.pgTable)("organization_staff", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_org_staff").on(t.organizationId, t.userId)]);
exports.organizationInvitations = (0, pg_core_1.pgTable)("organization_invitations", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    invitedUserId: (0, pg_core_1.uuid)("invited_user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    invitedById: (0, pg_core_1.uuid)("invited_by_id").references(() => users_1.users.id, { onDelete: "set null" }),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("pending"),
    expiresAt: (0, pg_core_1.timestamp)("expires_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_org_invitation").on(t.organizationId, t.invitedUserId)]);
exports.blacklists = (0, pg_core_1.pgTable)("blacklists", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    reason: (0, pg_core_1.text)("reason").notNull().default(""),
    isHard: (0, pg_core_1.boolean)("is_hard").notNull().default(false),
    createdById: (0, pg_core_1.uuid)("created_by_id").references(() => users_1.users.id, { onDelete: "set null" }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_blacklist").on(t.organizationId, t.userId)]);
exports.venues = (0, pg_core_1.pgTable)("venues", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    address: (0, pg_core_1.varchar)("address", { length: 500 }).notNull().default(""),
    cityId: (0, pg_core_1.uuid)("city_id").references(() => exports.cities.id, { onDelete: "set null" }),
    capacity: (0, pg_core_1.integer)("capacity").notNull().default(0),
    latitude: (0, pg_core_1.varchar)("latitude", { length: 30 }),
    longitude: (0, pg_core_1.varchar)("longitude", { length: 30 }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.eventSeries = (0, pg_core_1.pgTable)("event_series", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    slug: (0, pg_core_1.varchar)("slug", { length: 255 }).notNull(),
    description: (0, pg_core_1.text)("description").notNull().default(""),
    isPublic: (0, pg_core_1.boolean)("is_public").notNull().default(false),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_series_slug_org").on(t.organizationId, t.slug)]);
exports.organizationFollows = (0, pg_core_1.pgTable)("organization_follows", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => exports.organizations.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_org_follow").on(t.organizationId, t.userId)]);
//# sourceMappingURL=organizations.js.map