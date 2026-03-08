"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
exports.loadUser = loadUser;
exports.requireStaff = requireStaff;
exports.requireSuperuser = requireSuperuser;
exports.optionalAuth = optionalAuth;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const db_1 = require("../db");
const schema_1 = require("../db/schema");
const drizzle_orm_1 = require("drizzle-orm");
function requireAuth(req, res, next) {
    const token = extractToken(req);
    if (!token) {
        res.status(401).json({ detail: "Authentication required" });
        return;
    }
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        // Attach user info from token; full user load done per-request when needed
        req.user = {
            id: decoded.sub,
            username: "",
            email: "",
            isStaff: false,
            isSuperuser: false,
            isActive: true,
            emailVerified: true,
        };
        next();
    }
    catch {
        res.status(401).json({ detail: "Invalid or expired token" });
    }
}
async function loadUser(req, res, next) {
    if (!req.user)
        return next();
    try {
        const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id)).limit(1);
        if (!user || !user.isActive) {
            res.status(401).json({ detail: "User not found or inactive" });
            return;
        }
        req.user = {
            id: user.id,
            username: user.username,
            email: user.email,
            isStaff: user.isStaff,
            isSuperuser: user.isSuperuser,
            isActive: user.isActive,
            emailVerified: user.emailVerified,
        };
        next();
    }
    catch {
        res.status(500).json({ detail: "Internal server error" });
    }
}
function requireStaff(req, res, next) {
    if (!req.user?.isStaff && !req.user?.isSuperuser) {
        res.status(403).json({ detail: "Staff access required" });
        return;
    }
    next();
}
function requireSuperuser(req, res, next) {
    if (!req.user?.isSuperuser) {
        res.status(403).json({ detail: "Superuser access required" });
        return;
    }
    next();
}
function optionalAuth(req, res, next) {
    const token = extractToken(req);
    if (!token)
        return next();
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        req.user = {
            id: decoded.sub,
            username: "",
            email: "",
            isStaff: false,
            isSuperuser: false,
            isActive: true,
            emailVerified: true,
        };
    }
    catch {
        // Ignore invalid token in optional mode
    }
    next();
}
function extractToken(req) {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer "))
        return authHeader.slice(7);
    return null;
}
//# sourceMappingURL=auth.js.map