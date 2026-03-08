"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
async function runFix() {
    console.log("Applying manual schema fixes...");
    try {
        // 1. Add source to event_rsvps
        await index_1.pool.query(`
      ALTER TABLE "event_rsvps" ADD COLUMN IF NOT EXISTS "source" varchar(50) NOT NULL DEFAULT 'direct';
    `);
        console.log("Added source to event_rsvps");
        // 2. Add source to tickets
        await index_1.pool.query(`
      ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "source" varchar(50) NOT NULL DEFAULT 'direct';
    `);
        console.log("Added source to tickets");
        // 3. Create user_search_history
        await index_1.pool.query(`
      CREATE TABLE IF NOT EXISTS "user_search_history" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid REFERENCES "users"("id") ON DELETE CASCADE,
        "query" text NOT NULL,
        "language" varchar(50),
        "cost" varchar(50),
        "time" varchar(50),
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      );
    `);
        console.log("Created user_search_history table");
    }
    catch (err) {
        console.error("Error applying schema fixes:", err);
    }
    finally {
        await index_1.pool.end();
    }
}
runFix();
//# sourceMappingURL=fix.js.map