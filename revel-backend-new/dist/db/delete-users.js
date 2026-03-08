"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
async function deleteAllUsers() {
    console.log("Truncating all users (cascading)...");
    try {
        const res = await index_1.pool.query(`
      TRUNCATE TABLE "users" CASCADE;
    `);
        console.log(`Truncated users table and all dependent tables.`);
    }
    catch (err) {
        console.error("Error truncating users:", err);
    }
    finally {
        index_1.pool.end();
    }
}
deleteAllUsers();
//# sourceMappingURL=delete-users.js.map