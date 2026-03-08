import { Router, Request, Response } from "express";
import { z } from "zod";
import { eq, and, desc, gte } from "drizzle-orm";
import Stripe from "stripe";
import { db } from "../../db";
import { tickets, ticketTypes, discountCodes, ticketWallet, events } from "../../db/schema";
import { requireAuth } from "../../middleware/auth";
import { AppError, NotFoundError, ForbiddenError } from "../../middleware/errorHandler";
import { env } from "../../config/env";

export const ticketsRouter = Router();
const stripe = new Stripe(env.STRIPE_SECRET_KEY);

const createTicketTypeSchema = z.object({
  eventId: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  price: z.string().regex(/^\d+(\.\d{1,2})?$/),
  currency: z.string().length(3).default("EUR"),
  quantity: z.number().int().min(0),
  isVisible: z.boolean().default(true),
  requiresApproval: z.boolean().default(false),
  saleStartAt: z.string().datetime().optional(),
  saleEndAt: z.string().datetime().optional(),
  paymentExpiresMinutes: z.number().int().min(30).default(45),
});

// GET /api/tickets/types?eventId=... — list ticket types for an event
ticketsRouter.get("/types", async (req: Request, res: Response) => {
  const { eventId } = z.object({ eventId: z.string().uuid() }).parse(req.query);
  const rows = await db.select().from(ticketTypes).where(and(eq(ticketTypes.eventId, eventId), eq(ticketTypes.isVisible, true)));
  res.json(rows);
});

// POST /api/tickets/types — create ticket type
ticketsRouter.post("/types", requireAuth, async (req: Request, res: Response) => {
  const body = createTicketTypeSchema.parse(req.body);
  const [event] = await db.select().from(events).where(eq(events.id, body.eventId)).limit(1);
  if (!event) throw new NotFoundError("Event");

  const [tt] = await db.insert(ticketTypes).values({
    ...body,
    saleStartAt: body.saleStartAt ? new Date(body.saleStartAt) : undefined,
    saleEndAt: body.saleEndAt ? new Date(body.saleEndAt) : undefined,
  }).returning();
  res.status(201).json(tt);
});

// POST /api/tickets/purchase — initiate Stripe PaymentIntent for ticket
ticketsRouter.post("/purchase", requireAuth, async (req: Request, res: Response) => {
  const { ticketTypeId, discountCode: discountCodeStr } = z.object({
    ticketTypeId: z.string().uuid(),
    discountCode: z.string().optional(),
  }).parse(req.body);

  const [tt] = await db.select().from(ticketTypes).where(eq(ticketTypes.id, ticketTypeId)).limit(1);
  if (!tt) throw new NotFoundError("Ticket type");

  const [event] = await db.select().from(events).where(eq(events.id, tt.eventId)).limit(1);
  if (!event) throw new NotFoundError("Event");
  if (event.status !== "open") throw new AppError(400, "This event is not open for ticket sales");

  // Availability check
  if (tt.quantity > 0 && tt.soldCount >= tt.quantity) throw new AppError(400, "This ticket type is sold out");

  // Apply discount code
  let finalPrice = parseFloat(tt.price);
  let appliedDiscount = null;
  if (discountCodeStr) {
    const [dc] = await db.select().from(discountCodes)
      .where(and(eq(discountCodes.code, discountCodeStr), eq(discountCodes.isActive, true)))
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
    const [ticket] = await db.insert(tickets).values({
      eventId: tt.eventId,
      ticketTypeId: tt.id,
      userId: req.user!.id,
      status: "active",
      pricePaid: "0.00",
      currency: tt.currency,
    }).returning();
    await db.update(ticketTypes).set({ soldCount: tt.soldCount + 1 }).where(eq(ticketTypes.id, tt.id));
    return res.status(201).json({ ticket, paymentRequired: false });
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountInCents,
    currency: tt.currency.toLowerCase(),
    metadata: { ticketTypeId: tt.id, userId: req.user!.id, eventId: tt.eventId },
  });

  const paymentExpiresAt = new Date(Date.now() + tt.paymentExpiresMinutes * 60 * 1000);
  const [ticket] = await db.insert(tickets).values({
    eventId: tt.eventId,
    ticketTypeId: tt.id,
    userId: req.user!.id,
    status: "pending",
    pricePaid: finalPrice.toFixed(2),
    currency: tt.currency,
    stripePaymentIntentId: paymentIntent.id,
    paymentExpiresAt,
  }).returning();

  res.status(201).json({ ticket, paymentRequired: true, clientSecret: paymentIntent.client_secret });
});

// GET /api/tickets/wallet — user's ticket wallet
ticketsRouter.get("/wallet", requireAuth, async (req: Request, res: Response) => {
  const rows = await db
    .select({ wallet: ticketWallet, ticket: tickets })
    .from(ticketWallet)
    .innerJoin(tickets, eq(ticketWallet.ticketId, tickets.id))
    .where(eq(ticketWallet.userId, req.user!.id));
  res.json(rows);
});

// GET /api/tickets/my — current user's tickets
ticketsRouter.get("/my", requireAuth, async (req: Request, res: Response) => {
  const rows = await db.select().from(tickets).where(eq(tickets.userId, req.user!.id)).orderBy(desc(tickets.createdAt));
  res.json(rows);
});

// ─── Discount Codes ───────────────────────────────────────────────────────────
ticketsRouter.get("/discount-codes/:orgId", requireAuth, async (req: Request, res: Response) => {
  const rows = await db.select().from(discountCodes).where(eq(discountCodes.organizationId, req.params.orgId));
  res.json(rows);
});

ticketsRouter.post("/discount-codes", requireAuth, async (req: Request, res: Response) => {
  const body = z.object({
    organizationId: z.string().uuid(),
    eventId: z.string().uuid().optional(),
    code: z.string().min(1).max(100),
    discountType: z.enum(["percent", "fixed"]).default("percent"),
    discountValue: z.string(),
    maxUses: z.number().int().positive().optional(),
    validFrom: z.string().datetime().optional(),
    validUntil: z.string().datetime().optional(),
  }).parse(req.body);

  const [dc] = await db.insert(discountCodes).values({
    ...body,
    validFrom: body.validFrom ? new Date(body.validFrom) : undefined,
    validUntil: body.validUntil ? new Date(body.validUntil) : undefined,
  }).returning();
  res.status(201).json(dc);
});

// POST /api/tickets/stripe/webhook — Stripe webhook handler
ticketsRouter.post("/stripe/webhook", async (req: Request, res: Response) => {
  const sig = req.headers["stripe-signature"] as string;
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    res.status(400).json({ error: "Invalid webhook signature" });
    return;
  }

  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object as Stripe.PaymentIntent;
    const [ticket] = await db.select().from(tickets).where(eq(tickets.stripePaymentIntentId, pi.id)).limit(1);
    if (ticket) {
      await db.update(tickets).set({ status: "active", updatedAt: new Date() }).where(eq(tickets.id, ticket.id));
      if (ticket.ticketTypeId) {
        await db.update(ticketTypes).set({ soldCount: db.select({ count: ticketTypes.soldCount }).from(ticketTypes).where(eq(ticketTypes.id, ticket.ticketTypeId)) as any }).where(eq(ticketTypes.id, ticket.ticketTypeId));
      }
      // Add to wallet
      if (ticket.userId) {
        await db.insert(ticketWallet).values({ userId: ticket.userId, ticketId: ticket.id }).onConflictDoNothing();
      }
    }
  } else if (event.type === "payment_intent.payment_failed") {
    const pi = event.data.object as Stripe.PaymentIntent;
    await db.update(tickets).set({ status: "cancelled", updatedAt: new Date() }).where(eq(tickets.stripePaymentIntentId, pi.id));
  }

  res.json({ received: true });
});
