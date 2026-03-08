"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
async function runFixUser() {
    console.log("Applying manual schema fixes for User table...");
    try {
        await index_1.pool.query(`
      ALTER TABLE "users" 
      ADD COLUMN IF NOT EXISTS "current_location" varchar(255),
      ADD COLUMN IF NOT EXISTS "native_language" varchar(50),
      ADD COLUMN IF NOT EXISTS "interested_language" varchar(50);
    `);
        console.log("Added new fields to users table");
    }
    catch (err) {
        console.error("Error applying schema fixes:", err);
    }
    finally {
        await index_1.pool.end();
    }
}
runFixUser();
//# sourceMappingURL=fix-user.js.map