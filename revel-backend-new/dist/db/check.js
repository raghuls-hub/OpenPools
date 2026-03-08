"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
async function checkCols() {
    try {
        const res = await index_1.pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name='event_rsvps';
    `);
        console.log("Columns in event_rsvps:", res.rows.map(r => r.column_name));
    }
    catch (err) {
        console.error(err);
    }
    finally {
        index_1.pool.end();
    }
}
checkCols();
//# sourceMappingURL=check.js.map