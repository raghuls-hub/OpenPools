import {
  pgTable,
  uuid,
  varchar,
  boolean,
  text,
  timestamp,
  integer,
  numeric,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { events, eventInvitations } from "./events";
import { organizations } from "./organizations";

export const ticketTypes = pgTable(
  "ticket_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    description: text("description").notNull().default(""),
    price: numeric("price", { precision: 10, scale: 2 }).notNull().default("0.00"),
    currency: varchar("currency", { length: 3 }).notNull().default("EUR"),
    quantity: integer("quantity").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    isVisible: boolean("is_visible").notNull().default(true),
    requiresApproval: boolean("requires_approval").notNull().default(false),
    saleStartAt: timestamp("sale_start_at", { withTimezone: true }),
    saleEndAt: timestamp("sale_end_at", { withTimezone: true }),
    paymentExpiresMinutes: integer("payment_expires_minutes").notNull().default(45),
    stripeProductId: varchar("stripe_product_id", { length: 255 }),
    stripePriceId: varchar("stripe_price_id", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const tickets = pgTable(
  "tickets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    ticketTypeId: uuid("ticket_type_id").references(() => ticketTypes.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    guestEmail: varchar("guest_email", { length: 254 }),
    guestName: varchar("guest_name", { length: 255 }),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    pricePaid: numeric("price_paid", { precision: 10, scale: 2 }).notNull().default("0.00"),
    currency: varchar("currency", { length: 3 }).notNull().default("EUR"),
    stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }),
    stripeAccountId: varchar("stripe_account_id", { length: 255 }),
    checkInAt: timestamp("check_in_at", { withTimezone: true }),
    paymentExpiresAt: timestamp("payment_expires_at", { withTimezone: true }),
    invitationId: uuid("invitation_id").references(() => eventInvitations.id, { onDelete: "set null" }),
    qrCode: text("qr_code"),
    source: varchar("source", { length: 50 }).notNull().default("direct"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ticket_event_user_idx").on(t.eventId, t.userId),
    index("ticket_status_idx").on(t.status),
    index("ticket_stripe_intent_idx").on(t.stripePaymentIntentId),
  ]
);

export const discountCodes = pgTable(
  "discount_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 100 }).notNull(),
    discountType: varchar("discount_type", { length: 20 }).notNull().default("percent"),
    discountValue: numeric("discount_value", { precision: 10, scale: 2 }).notNull(),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").notNull().default(0),
    validFrom: timestamp("valid_from", { withTimezone: true }),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_discount_code_org").on(t.organizationId, t.code)]
);

export const ticketWallet = pgTable(
  "ticket_wallet",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    ticketId: uuid("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_wallet_ticket").on(t.userId, t.ticketId)]
);

export const stripeConnectedAccounts = pgTable(
  "stripe_connected_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }).unique(),
    stripeAccountId: varchar("stripe_account_id", { length: 255 }).notNull().unique(),
    isEnabled: boolean("is_enabled").notNull().default(false),
    chargesEnabled: boolean("charges_enabled").notNull().default(false),
    payoutsEnabled: boolean("payouts_enabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);
