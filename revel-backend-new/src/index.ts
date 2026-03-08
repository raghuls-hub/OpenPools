import "dotenv/config";
import "express-async-errors";
import { createApp } from "./app";
import { env } from "./config/env";
import { pool } from "./db";
import { logger } from "./utils/logger";

const app = createApp();

async function startServer() {
  // Test DB connection
  try {
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    logger.info("✅ Database connection established");
  } catch (err) {
    logger.error("❌ Failed to connect to database", { err });
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    logger.info(`🚀 Revel API (v${env.VERSION}) running on http://localhost:${env.PORT}`);
    logger.info(`📚 API docs: http://localhost:${env.PORT}/api/docs`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    logger.info("Shutting down gracefully...");
    server.close(async () => {
      await pool.end();
      logger.info("Server closed.");
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

startServer().catch((err) => {
  logger.error("Failed to start server", { err });
  process.exit(1);
});
