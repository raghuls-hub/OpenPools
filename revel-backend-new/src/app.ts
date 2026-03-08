import express, { Express } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { authRouter } from "./modules/auth/routes";
import { accountsRouter } from "./modules/accounts/routes";
import { eventsRouter } from "./modules/events/routes";
import { organizationsRouter } from "./modules/organizations/routes";
import { ticketsRouter } from "./modules/tickets/routes";
import { notificationsRouter } from "./modules/notifications/routes";
import { geoRouter } from "./modules/geo/routes";
import { adminRouter } from "./modules/admin/routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { logger } from "./utils/logger";

const swaggerDocument = {
  openapi: "3.0.0",
  info: { title: "Revel API", version: env.VERSION, description: "Revel Event Manager REST API" },
  servers: [{ url: `http://localhost:${env.PORT}`, description: "Local" }],
  components: {
    securitySchemes: { BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
  },
  security: [{ BearerAuth: [] }],
  paths: {},
};

export function createApp(): Express {
  const app = express();

  // Security headers
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  // CORS
  const allowedOrigins = env.CORS_ORIGINS.split(",").map((o) => o.trim());
  app.use(cors({ origin: allowedOrigins, credentials: true }));

  // Rate limiting — applied globally
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false });
  app.use(limiter);

  // Parse JSON — but NOT for Stripe webhook (needs raw body)
  app.use((req, res, next) => {
    if (req.originalUrl === "/api/tickets/stripe/webhook") {
      express.raw({ type: "application/json" })(req, res, next);
    } else {
      express.json({ limit: "10mb" })(req, res, next);
    }
  });
  app.use(express.urlencoded({ extended: true }));

  // Request logger
  app.use((req, _res, next) => {
    logger.debug(`${req.method} ${req.path}`);
    next();
  });

  // Health & version
  app.get("/api/healthcheck", (_req, res) => res.json({ ok: true, version: env.VERSION }));
  app.get("/api/version", (_req, res) => res.json({ version: env.VERSION }));

  // API Docs
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  // Routes
  app.use("/api/auth", authRouter);
  app.use("/api/accounts", accountsRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/organizations", organizationsRouter);
  app.use("/api/tickets", ticketsRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/cities", geoRouter);
  app.use("/api/admin", adminRouter);

  // 404 & error handlers (must be last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
