import {
  pgTable,
  uuid,
  varchar,
  boolean,
  text,
  timestamp,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { organizations, cities, venues, eventSeries, tags } from "./organizations";

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull(),
    description: text("description"),
    invitationMessage: text("invitation_message"),
    status: varchar("status", { length: 20 }).notNull().default("draft"),
    visibility: varchar("visibility", { length: 20 }).notNull().default("private"),
    eventType: varchar("event_type", { length: 20 }).notNull().default("private"),
    eventSeriesId: uuid("event_series_id").references(() => eventSeries.id, { onDelete: "set null" }),
    venueId: uuid("venue_id").references(() => venues.id, { onDelete: "set null" }),
    cityId: uuid("city_id").references(() => cities.id, { onDelete: "set null" }),
    address: varchar("address", { length: 500 }).notNull().default(""),
    addressVisibility: varchar("address_visibility", { length: 20 }).notNull().default("public"),
    latitude: varchar("latitude", { length: 30 }),
    longitude: varchar("longitude", { length: 30 }),
    maxAttendees: integer("max_attendees").notNull().default(0),
    attendeeCount: integer("attendee_count").notNull().default(0),
    maxTicketsPerUser: integer("max_tickets_per_user").notNull().default(1),
    waitlistOpen: boolean("waitlist_open").notNull().default(false),
    requiresTicket: boolean("requires_ticket").notNull().default(true),
    requiresFullProfile: boolean("requires_full_profile").notNull().default(false),
    potluckOpen: boolean("potluck_open").notNull().default(false),
    acceptInvitationRequests: boolean("accept_invitation_requests").notNull().default(false),
    canAttendWithoutLogin: boolean("can_attend_without_login").notNull().default(true),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    rsvpBefore: timestamp("rsvp_before", { withTimezone: true }),
    applyBefore: timestamp("apply_before", { withTimezone: true }),
    checkInStartsAt: timestamp("check_in_starts_at", { withTimezone: true }),
    checkInEndsAt: timestamp("check_in_ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("unique_event_slug_org").on(t.organizationId, t.slug),
    index("event_visibility_status_idx").on(t.visibility, t.status),
    index("event_org_status_idx").on(t.organizationId, t.status),
    index("event_start_idx").on(t.startAt),
    index("event_status_start_idx").on(t.status, t.startAt),
  ]
);

export const eventTags = pgTable(
  "event_tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_event_tag").on(t.eventId, t.tagId)]
);

export const eventInvitations = pgTable(
  "event_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    invitedById: uuid("invited_by_id").references(() => users.id, { onDelete: "set null" }),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    overridesMaxAttendees: boolean("overrides_max_attendees").notNull().default(false),
    message: text("message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_event_invitation").on(t.eventId, t.userId)]
);

export const eventRsvps = pgTable(
  "event_rsvps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 10 }).notNull().default("yes"),
    source: varchar("source", { length: 50 }).notNull().default("direct"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_event_rsvp").on(t.eventId, t.userId)]
);

export const eventWaitlist = pgTable(
  "event_waitlist",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_event_waitlist").on(t.eventId, t.userId)]
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const potlucks = pgTable(
  "potlucks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }).unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const potluckItems = pgTable(
  "potluck_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    potluckId: uuid("potluck_id").notNull().references(() => potlucks.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: varchar("name", { length: 255 }).notNull(),
    quantity: integer("quantity").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const attendeeVisibilityFlags = pgTable(
  "attendee_visibility_flags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    targetId: uuid("target_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    isVisible: boolean("is_visible").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("unique_attendee_visibility").on(t.userId, t.eventId, t.targetId),
    index("attendee_visibility_event_idx").on(t.eventId, t.targetId),
  ]
);
