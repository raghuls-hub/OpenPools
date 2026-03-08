"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.geoRouter = void 0;
const express_1 = require("express");
const drizzle_orm_1 = require("drizzle-orm");
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
exports.geoRouter = (0, express_1.Router)();
// GET /api/cities?q=Vienna
exports.geoRouter.get("/", async (req, res) => {
    const q = req.query.q || "";
    if (q.length < 2) {
        res.json([]);
        return;
    }
    const results = await db_1.db.select().from(schema_1.cities)
        .where((0, drizzle_orm_1.ilike)(schema_1.cities.name, `%${q}%`))
        .limit(20)
        .orderBy(schema_1.cities.name);
    res.json(results);
});
//# sourceMappingURL=routes.js.map