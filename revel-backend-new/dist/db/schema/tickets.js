"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stripeConnectedAccounts = exports.ticketWallet = exports.discountCodes = exports.tickets = exports.ticketTypes = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
const users_1 = require("./users");
const events_1 = require("./events");
const organizations_1 = require("./organizations");
exports.ticketTypes = (0, pg_core_1.pgTable)("ticket_types", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => events_1.events.id, { onDelete: "cascade" }),
    name: (0, pg_core_1.varchar)("name", { length: 255 }).notNull(),
    description: (0, pg_core_1.text)("description").notNull().default(""),
    price: (0, pg_core_1.numeric)("price", { precision: 10, scale: 2 }).notNull().default("0.00"),
    currency: (0, pg_core_1.varchar)("currency", { length: 3 }).notNull().default("EUR"),
    quantity: (0, pg_core_1.integer)("quantity").notNull().default(0),
    soldCount: (0, pg_core_1.integer)("sold_count").notNull().default(0),
    isVisible: (0, pg_core_1.boolean)("is_visible").notNull().default(true),
    requiresApproval: (0, pg_core_1.boolean)("requires_approval").notNull().default(false),
    saleStartAt: (0, pg_core_1.timestamp)("sale_start_at", { withTimezone: true }),
    saleEndAt: (0, pg_core_1.timestamp)("sale_end_at", { withTimezone: true }),
    paymentExpiresMinutes: (0, pg_core_1.integer)("payment_expires_minutes").notNull().default(45),
    stripeProductId: (0, pg_core_1.varchar)("stripe_product_id", { length: 255 }),
    stripePriceId: (0, pg_core_1.varchar)("stripe_price_id", { length: 255 }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.tickets = (0, pg_core_1.pgTable)("tickets", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => events_1.events.id, { onDelete: "cascade" }),
    ticketTypeId: (0, pg_core_1.uuid)("ticket_type_id").references(() => exports.ticketTypes.id, { onDelete: "set null" }),
    userId: (0, pg_core_1.uuid)("user_id").references(() => users_1.users.id, { onDelete: "set null" }),
    guestEmail: (0, pg_core_1.varchar)("guest_email", { length: 254 }),
    guestName: (0, pg_core_1.varchar)("guest_name", { length: 255 }),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("pending"),
    pricePaid: (0, pg_core_1.numeric)("price_paid", { precision: 10, scale: 2 }).notNull().default("0.00"),
    currency: (0, pg_core_1.varchar)("currency", { length: 3 }).notNull().default("EUR"),
    stripePaymentIntentId: (0, pg_core_1.varchar)("stripe_payment_intent_id", { length: 255 }),
    stripeAccountId: (0, pg_core_1.varchar)("stripe_account_id", { length: 255 }),
    checkInAt: (0, pg_core_1.timestamp)("check_in_at", { withTimezone: true }),
    paymentExpiresAt: (0, pg_core_1.timestamp)("payment_expires_at", { withTimezone: true }),
    invitationId: (0, pg_core_1.uuid)("invitation_id").references(() => events_1.eventInvitations.id, { onDelete: "set null" }),
    qrCode: (0, pg_core_1.text)("qr_code"),
    source: (0, pg_core_1.varchar)("source", { length: 50 }).notNull().default("direct"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.index)("ticket_event_user_idx").on(t.eventId, t.userId),
    (0, pg_core_1.index)("ticket_status_idx").on(t.status),
    (0, pg_core_1.index)("ticket_stripe_intent_idx").on(t.stripePaymentIntentId),
]);
exports.discountCodes = (0, pg_core_1.pgTable)("discount_codes", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => organizations_1.organizations.id, { onDelete: "cascade" }),
    eventId: (0, pg_core_1.uuid)("event_id").references(() => events_1.events.id, { onDelete: "cascade" }),
    code: (0, pg_core_1.varchar)("code", { length: 100 }).notNull(),
    discountType: (0, pg_core_1.varchar)("discount_type", { length: 20 }).notNull().default("percent"),
    discountValue: (0, pg_core_1.numeric)("discount_value", { precision: 10, scale: 2 }).notNull(),
    maxUses: (0, pg_core_1.integer)("max_uses"),
    usedCount: (0, pg_core_1.integer)("used_count").notNull().default(0),
    validFrom: (0, pg_core_1.timestamp)("valid_from", { withTimezone: true }),
    validUntil: (0, pg_core_1.timestamp)("valid_until", { withTimezone: true }),
    isActive: (0, pg_core_1.boolean)("is_active").notNull().default(true),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_discount_code_org").on(t.organizationId, t.code)]);
exports.ticketWallet = (0, pg_core_1.pgTable)("ticket_wallet", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    ticketId: (0, pg_core_1.uuid)("ticket_id").notNull().references(() => exports.tickets.id, { onDelete: "cascade" }),
    addedAt: (0, pg_core_1.timestamp)("added_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_wallet_ticket").on(t.userId, t.ticketId)]);
exports.stripeConnectedAccounts = (0, pg_core_1.pgTable)("stripe_connected_accounts", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    organizationId: (0, pg_core_1.uuid)("organization_id").notNull().references(() => organizations_1.organizations.id, { onDelete: "cascade" }).unique(),
    stripeAccountId: (0, pg_core_1.varchar)("stripe_account_id", { length: 255 }).notNull().unique(),
    isEnabled: (0, pg_core_1.boolean)("is_enabled").notNull().default(false),
    chargesEnabled: (0, pg_core_1.boolean)("charges_enabled").notNull().default(false),
    payoutsEnabled: (0, pg_core_1.boolean)("payouts_enabled").notNull().default(false),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
//# sourceMappingURL=tickets.js.map