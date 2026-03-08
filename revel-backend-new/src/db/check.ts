import { pool } from "./index";

async function checkCols() {
  try {
    const res = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='event_rsvps';
    `);
    console.log("Columns in event_rsvps:", res.rows.map(r => r.column_name));
  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}
checkCols();
