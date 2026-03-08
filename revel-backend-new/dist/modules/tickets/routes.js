"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ticketsRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const stripe_1 = __importDefault(require("stripe"));
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
const env_1 = require("../../config/env");
exports.ticketsRouter = (0, express_1.Router)();
const stripe = new stripe_1.default(env_1.env.STRIPE_SECRET_KEY);
const createTicketTypeSchema = zod_1.z.object({
    eventId: zod_1.z.string().uuid(),
    name: zod_1.z.string().min(1).max(255),
    description: zod_1.z.string().optional(),
    price: zod_1.z.string().regex(/^\d+(\.\d{1,2})?$/),
    currency: zod_1.z.string().length(3).default("EUR"),
    quantity: zod_1.z.number().int().min(0),
    isVisible: zod_1.z.boolean().default(true),
    requiresApproval: zod_1.z.boolean().default(false),
    saleStartAt: zod_1.z.string().datetime().optional(),
    saleEndAt: zod_1.z.string().datetime().optional(),
    paymentExpiresMinutes: zod_1.z.number().int().min(30).default(45),
});
// GET /api/tickets/types?eventId=... — list ticket types for an event
exports.ticketsRouter.get("/types", async (req, res) => {
    const { eventId } = zod_1.z.object({ eventId: zod_1.z.string().uuid() }).parse(req.query);
    const rows = await db_1.db.select().from(schema_1.ticketTypes).where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.ticketTypes.eventId, eventId), (0, drizzle_orm_1.eq)(schema_1.ticketTypes.isVisible, true)));
    res.json(rows);
});
// POST /api/tickets/types — create ticket type
exports.ticketsRouter.post("/types", auth_1.requireAuth, async (req, res) => {
    const body = createTicketTypeSchema.parse(req.body);
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, body.eventId)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    const [tt] = await db_1.db.insert(schema_1.ticketTypes).values({
        ...body,
        saleStartAt: body.saleStartAt ? new Date(body.saleStartAt) : undefined,
        saleEndAt: body.saleEndAt ? new Date(body.saleEndAt) : undefined,
    }).returning();
    res.status(201).json(tt);
});
// POST /api/tickets/purchase — initiate Stripe PaymentIntent for ticket
exports.ticketsRouter.post("/purchase", auth_1.requireAuth, async (req, res) => {
    const { ticketTypeId, discountCode: discountCodeStr } = zod_1.z.object({
        ticketTypeId: zod_1.z.string().uuid(),
        discountCode: zod_1.z.string().optional(),
    }).parse(req.body);
    const [tt] = await db_1.db.select().from(schema_1.ticketTypes).where((0, drizzle_orm_1.eq)(schema_1.ticketTypes.id, ticketTypeId)).limit(1);
    if (!tt)
        throw new errorHandler_1.NotFoundError("Ticket type");
    const [event] = await db_1.db.select().from(schema_1.events).where((0, drizzle_orm_1.eq)(schema_1.events.id, tt.eventId)).limit(1);
    if (!event)
        throw new errorHandler_1.NotFoundError("Event");
    if (event.status !== "open")
        throw new errorHandler_1.AppError(400, "This event is not open for ticket sales");
    // Availability check
    if (tt.quantity > 0 && tt.soldCount >= tt.quantity)
        throw new errorHandler_1.AppError(400, "This ticket type is sold out");
    // Apply discount code
    let finalPrice = parseFloat(tt.price);
    let appliedDiscount = null;
    if (discountCodeStr) {
        const [dc] = await db_1.db.select().from(schema_1.discountCodes)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.discountCodes.code, discountCodeStr), (0, drizzle_orm_1.eq)(schema_1.discountCodes.isActive, true)))
            .limit(1);
        if (dc) {
            if (!dc.maxUses || dc.usedCount < dc.maxUses) {
                const discVal = parseFloat(dc.discountValue);
                finalPrice = dc.discountType === "percent" ? finalPrice * (1 - discVal / 100) : Math.max(0, finalPrice - discVal);
                appliedDiscount = dc;
            }
        }
    }
    const amountInCents = Math.round(finalPrice * 100);
    if (amountInCents === 0) {
        // Free ticket — create directly
        const [ticket] = await db_1.db.insert(schema_1.tickets).values({
            eventId: tt.eventId,
            ticketTypeId: tt.id,
            userId: req.user.id,
            status: "active",
            pricePaid: "0.00",
            currency: tt.currency,
        }).returning();
        await db_1.db.update(schema_1.ticketTypes).set({ soldCount: tt.soldCount + 1 }).where((0, drizzle_orm_1.eq)(schema_1.ticketTypes.id, tt.id));
        return res.status(201).json({ ticket, paymentRequired: false });
    }
    const paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: tt.currency.toLowerCase(),
        metadata: { ticketTypeId: tt.id, userId: req.user.id, eventId: tt.eventId },
    });
    const paymentExpiresAt = new Date(Date.now() + tt.paymentExpiresMinutes * 60 * 1000);
    const [ticket] = await db_1.db.insert(schema_1.tickets).values({
        eventId: tt.eventId,
        ticketTypeId: tt.id,
        userId: req.user.id,
        status: "pending",
        pricePaid: finalPrice.toFixed(2),
        currency: tt.currency,
        stripePaymentIntentId: paymentIntent.id,
        paymentExpiresAt,
    }).returning();
    res.status(201).json({ ticket, paymentRequired: true, clientSecret: paymentIntent.client_secret });
});
// GET /api/tickets/wallet — user's ticket wallet
exports.ticketsRouter.get("/wallet", auth_1.requireAuth, async (req, res) => {
    const rows = await db_1.db
        .select({ wallet: schema_1.ticketWallet, ticket: schema_1.tickets })
        .from(schema_1.ticketWallet)
        .innerJoin(schema_1.tickets, (0, drizzle_orm_1.eq)(schema_1.ticketWallet.ticketId, schema_1.tickets.id))
        .where((0, drizzle_orm_1.eq)(schema_1.ticketWallet.userId, req.user.id));
    res.json(rows);
});
// GET /api/tickets/my — current user's tickets
exports.ticketsRouter.get("/my", auth_1.requireAuth, async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.tickets).where((0, drizzle_orm_1.eq)(schema_1.tickets.userId, req.user.id)).orderBy((0, drizzle_orm_1.desc)(schema_1.tickets.createdAt));
    res.json(rows);
});
// ─── Discount Codes ───────────────────────────────────────────────────────────
exports.ticketsRouter.get("/discount-codes/:orgId", auth_1.requireAuth, async (req, res) => {
    const rows = await db_1.db.select().from(schema_1.discountCodes).where((0, drizzle_orm_1.eq)(schema_1.discountCodes.organizationId, req.params.orgId));
    res.json(rows);
});
exports.ticketsRouter.post("/discount-codes", auth_1.requireAuth, async (req, res) => {
    const body = zod_1.z.object({
        organizationId: zod_1.z.string().uuid(),
        eventId: zod_1.z.string().uuid().optional(),
        code: zod_1.z.string().min(1).max(100),
        discountType: zod_1.z.enum(["percent", "fixed"]).default("percent"),
        discountValue: zod_1.z.string(),
        maxUses: zod_1.z.number().int().positive().optional(),
        validFrom: zod_1.z.string().datetime().optional(),
        validUntil: zod_1.z.string().datetime().optional(),
    }).parse(req.body);
    const [dc] = await db_1.db.insert(schema_1.discountCodes).values({
        ...body,
        validFrom: body.validFrom ? new Date(body.validFrom) : undefined,
        validUntil: body.validUntil ? new Date(body.validUntil) : undefined,
    }).returning();
    res.status(201).json(dc);
});
// POST /api/tickets/stripe/webhook — Stripe webhook handler
exports.ticketsRouter.post("/stripe/webhook", async (req, res) => {
    const sig = req.headers["stripe-signature"];
    let event;
    try {
        event = stripe.webhooks.constructEvent(req.body, sig, env_1.env.STRIPE_WEBHOOK_SECRET);
    }
    catch {
        res.status(400).json({ error: "Invalid webhook signature" });
        return;
    }
    if (event.type === "payment_intent.succeeded") {
        const pi = event.data.object;
        const [ticket] = await db_1.db.select().from(schema_1.tickets).where((0, drizzle_orm_1.eq)(schema_1.tickets.stripePaymentIntentId, pi.id)).limit(1);
        if (ticket) {
            await db_1.db.update(schema_1.tickets).set({ status: "active", updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.tickets.id, ticket.id));
            if (ticket.ticketTypeId) {
                await db_1.db.update(schema_1.ticketTypes).set({ soldCount: db_1.db.select({ count: schema_1.ticketTypes.soldCount }).from(schema_1.ticketTypes).where((0, drizzle_orm_1.eq)(schema_1.ticketTypes.id, ticket.ticketTypeId)) }).where((0, drizzle_orm_1.eq)(schema_1.ticketTypes.id, ticket.ticketTypeId));
            }
            // Add to wallet
            if (ticket.userId) {
                await db_1.db.insert(schema_1.ticketWallet).values({ userId: ticket.userId, ticketId: ticket.id }).onConflictDoNothing();
            }
        }
    }
    else if (event.type === "payment_intent.payment_failed") {
        const pi = event.data.object;
        await db_1.db.update(schema_1.tickets).set({ status: "cancelled", updatedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.tickets.stripePaymentIntentId, pi.id));
    }
    res.json({ received: true });
});
//# sourceMappingURL=routes.js.map