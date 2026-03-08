import type { Config } from "drizzle-kit";
import * as dotenv from "dotenv";
dotenv.config();

export default {
  schema: "./src/db/schema",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432"),
    user: process.env.DB_USER || "revel",
    password: process.env.DB_PASSWORD || "revel-password",
    database: process.env.DB_NAME || "revel",
    ssl: false,
  },
} satisfies Config;
