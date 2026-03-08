"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
require("express-async-errors");
const app_1 = require("./app");
const env_1 = require("./config/env");
const db_1 = require("./db");
const logger_1 = require("./utils/logger");
const app = (0, app_1.createApp)();
async function startServer() {
    // Test DB connection
    try {
        const client = await db_1.pool.connect();
        await client.query("SELECT 1");
        client.release();
        logger_1.logger.info("✅ Database connection established");
    }
    catch (err) {
        logger_1.logger.error("❌ Failed to connect to database", { err });
        process.exit(1);
    }
    const server = app.listen(env_1.env.PORT, () => {
        logger_1.logger.info(`🚀 Revel API (v${env_1.env.VERSION}) running on http://localhost:${env_1.env.PORT}`);
        logger_1.logger.info(`📚 API docs: http://localhost:${env_1.env.PORT}/api/docs`);
    });
    // Graceful shutdown
    const shutdown = async () => {
        logger_1.logger.info("Shutting down gracefully...");
        server.close(async () => {
            await db_1.pool.end();
            logger_1.logger.info("Server closed.");
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10000);
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
}
startServer().catch((err) => {
    logger_1.logger.error("Failed to start server", { err });
    process.exit(1);
});
//# sourceMappingURL=index.js.map