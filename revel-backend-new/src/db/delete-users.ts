import { pool } from "./index";

async function deleteAllUsers() {
  console.log("Truncating all users (cascading)...");
  try {
    const res = await pool.query(`
      TRUNCATE TABLE "users" CASCADE;
    `);
    console.log(`Truncated users table and all dependent tables.`);
  } catch (err) {
    console.error("Error truncating users:", err);
  } finally {
    pool.end();
  }
}

deleteAllUsers();
