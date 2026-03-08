"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = require("express-rate-limit");
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const env_1 = require("./config/env");
const routes_1 = require("./modules/auth/routes");
const routes_2 = require("./modules/accounts/routes");
const routes_3 = require("./modules/events/routes");
const routes_4 = require("./modules/organizations/routes");
const routes_5 = require("./modules/tickets/routes");
const routes_6 = require("./modules/notifications/routes");
const routes_7 = require("./modules/geo/routes");
const routes_8 = require("./modules/admin/routes");
const errorHandler_1 = require("./middleware/errorHandler");
const logger_1 = require("./utils/logger");
const swaggerDocument = {
    openapi: "3.0.0",
    info: { title: "Revel API", version: env_1.env.VERSION, description: "Revel Event Manager REST API" },
    servers: [{ url: `http://localhost:${env_1.env.PORT}`, description: "Local" }],
    components: {
        securitySchemes: { BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    },
    security: [{ BearerAuth: [] }],
    paths: {},
};
function createApp() {
    const app = (0, express_1.default)();
    // Security headers
    app.use((0, helmet_1.default)({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
    // CORS
    const allowedOrigins = env_1.env.CORS_ORIGINS.split(",").map((o) => o.trim());
    app.use((0, cors_1.default)({ origin: allowedOrigins, credentials: true }));
    // Rate limiting — applied globally
    const limiter = (0, express_rate_limit_1.rateLimit)({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false });
    app.use(limiter);
    // Parse JSON — but NOT for Stripe webhook (needs raw body)
    app.use((req, res, next) => {
        if (req.originalUrl === "/api/tickets/stripe/webhook") {
            express_1.default.raw({ type: "application/json" })(req, res, next);
        }
        else {
            express_1.default.json({ limit: "10mb" })(req, res, next);
        }
    });
    app.use(express_1.default.urlencoded({ extended: true }));
    // Request logger
    app.use((req, _res, next) => {
        logger_1.logger.debug(`${req.method} ${req.path}`);
        next();
    });
    // Health & version
    app.get("/api/healthcheck", (_req, res) => res.json({ ok: true, version: env_1.env.VERSION }));
    app.get("/api/version", (_req, res) => res.json({ version: env_1.env.VERSION }));
    // API Docs
    app.use("/api/docs", swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(swaggerDocument));
    // Routes
    app.use("/api/auth", routes_1.authRouter);
    app.use("/api/accounts", routes_2.accountsRouter);
    app.use("/api/events", routes_3.eventsRouter);
    app.use("/api/organizations", routes_4.organizationsRouter);
    app.use("/api/tickets", routes_5.ticketsRouter);
    app.use("/api/notifications", routes_6.notificationsRouter);
    app.use("/api/cities", routes_7.geoRouter);
    app.use("/api/admin", routes_8.adminRouter);
    // 404 & error handlers (must be last)
    app.use(errorHandler_1.notFoundHandler);
    app.use(errorHandler_1.errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map