"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.attendeeVisibilityFlags = exports.potluckItems = exports.potlucks = exports.announcements = exports.eventWaitlist = exports.eventRsvps = exports.eventInvitations = exports.eventTags = exports.events = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
const users_1 = require("./users");
const organizations_1 = require("./organizations");
exports.events = (0, pg_core_1.pgTable)("events", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => organizations_1.organizations.id, { onDelete: "cascade" }),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    slug: (0, pg_core_1.varchar)("slug", { length: 255 }).notNull(),
    description: (0, pg_core_1.text)("description"),
    invitationMessage: (0, pg_core_1.text)("invitation_message"),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("draft"),
    visibility: (0, pg_core_1.varchar)("visibility", { length: 20 }).notNull().default("private"),
    eventType: (0, pg_core_1.varchar)("event_type", { length: 20 }).notNull().default("private"),
    eventSeriesId: (0, pg_core_1.uuid)("event_series_id").references(() => organizations_1.eventSeries.id, { onDelete: "set null" }),
    venueId: (0, pg_core_1.uuid)("venue_id").references(() => organizations_1.venues.id, { onDelete: "set null" }),
    cityId: (0, pg_core_1.uuid)("city_id").references(() => organizations_1.cities.id, { onDelete: "set null" }),
    address: (0, pg_core_1.varchar)("address", { length: 500 }).notNull().default(""),
    addressVisibility: (0, pg_core_1.varchar)("address_visibility", { length: 20 }).notNull().default("public"),
    latitude: (0, pg_core_1.varchar)("latitude", { length: 30 }),
    longitude: (0, pg_core_1.varchar)("longitude", { length: 30 }),
    maxAttendees: (0, pg_core_1.integer)("max_attendees").notNull().default(0),
    attendeeCount: (0, pg_core_1.integer)("attendee_count").notNull().default(0),
    maxTicketsPerUser: (0, pg_core_1.integer)("max_tickets_per_user").notNull().default(1),
    waitlistOpen: (0, pg_core_1.boolean)("waitlist_open").notNull().default(false),
    requiresTicket: (0, pg_core_1.boolean)("requires_ticket").notNull().default(true),
    requiresFullProfile: (0, pg_core_1.boolean)("requires_full_profile").notNull().default(false),
    potluckOpen: (0, pg_core_1.boolean)("potluck_open").notNull().default(false),
    acceptInvitationRequests: (0, pg_core_1.boolean)("accept_invitation_requests").notNull().default(false),
    canAttendWithoutLogin: (0, pg_core_1.boolean)("can_attend_without_login").notNull().default(true),
    startAt: (0, pg_core_1.timestamp)("start_at", { withTimezone: true }).notNull(),
    endAt: (0, pg_core_1.timestamp)("end_at", { withTimezone: true }).notNull(),
    rsvpBefore: (0, pg_core_1.timestamp)("rsvp_before", { withTimezone: true }),
    applyBefore: (0, pg_core_1.timestamp)("apply_before", { withTimezone: true }),
    checkInStartsAt: (0, pg_core_1.timestamp)("check_in_starts_at", { withTimezone: true }),
    checkInEndsAt: (0, pg_core_1.timestamp)("check_in_ends_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.uniqueIndex)("unique_event_slug_org").on(t.organizationId, t.slug),
    (0, pg_core_1.index)("event_visibility_status_idx").on(t.visibility, t.status),
    (0, pg_core_1.index)("event_org_status_idx").on(t.organizationId, t.status),
    (0, pg_core_1.index)("event_start_idx").on(t.startAt),
    (0, pg_core_1.index)("event_status_start_idx").on(t.status, t.startAt),
]);
exports.eventTags = (0, pg_core_1.pgTable)("event_tags", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }),
    tagId: (0, pg_core_1.uuid)("tag_id").notNull().references(() => organizations_1.tags.id, { onDelete: "cascade" }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_event_tag").on(t.eventId, t.tagId)]);
exports.eventInvitations = (0, pg_core_1.pgTable)("event_invitations", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    invitedById: (0, pg_core_1.uuid)("invited_by_id").references(() => users_1.users.id, { onDelete: "set null" }),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("pending"),
    overridesMaxAttendees: (0, pg_core_1.boolean)("overrides_max_attendees").notNull().default(false),
    message: (0, pg_core_1.text)("message"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_event_invitation").on(t.eventId, t.userId)]);
exports.eventRsvps = (0, pg_core_1.pgTable)("event_rsvps", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    status: (0, pg_core_1.varchar)("status", { length: 10 }).notNull().default("yes"),
    source: (0, pg_core_1.varchar)("source", { length: 50 }).notNull().default("direct"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_event_rsvp").on(t.eventId, t.userId)]);
exports.eventWaitlist = (0, pg_core_1.pgTable)("event_waitlist", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_event_waitlist").on(t.eventId, t.userId)]);
exports.announcements = (0, pg_core_1.pgTable)("announcements", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }),
    title: (0, pg_core_1.varchar)("title", { length: 255 }).notNull(),
    body: (0, pg_core_1.text)("body").notNull(),
    sentAt: (0, pg_core_1.timestamp)("sent_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.potlucks = (0, pg_core_1.pgTable)("potlucks", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }).unique(),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.potluckItems = (0, pg_core_1.pgTable)("potluck_items", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    potluckId: (0, pg_core_1.uuid)("potluck_id").notNull().references(() => exports.potlucks.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").references(() => users_1.users.id, { onDelete: "set null" }),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    quantity: (0, pg_core_1.integer)("quantity").notNull().default(1),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.attendeeVisibilityFlags = (0, pg_core_1.pgTable)("attendee_visibility_flags", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => exports.events.id, { onDelete: "cascade" }),
    targetId: (0, pg_core_1.uuid)("target_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    isVisible: (0, pg_core_1.boolean)("is_visible").notNull().default(false),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.uniqueIndex)("unique_attendee_visibility").on(t.userId, t.eventId, t.targetId),
    (0, pg_core_1.index)("attendee_visibility_event_idx").on(t.eventId, t.targetId),
]);
//# sourceMappingURL=events.js.map