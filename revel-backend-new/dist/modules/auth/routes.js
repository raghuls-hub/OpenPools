"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const zod_1 = require("zod");
const drizzle_orm_1 = require("drizzle-orm");
const speakeasy_1 = __importDefault(require("speakeasy"));
const qrcode_1 = __importDefault(require("qrcode"));
const db_1 = require("../../db");
const schema_1 = require("../../db/schema");
const env_1 = require("../../config/env");
const auth_1 = require("../../middleware/auth");
const errorHandler_1 = require("../../middleware/errorHandler");
const email_1 = require("../../utils/email");
const logger_1 = require("../../utils/logger");
exports.authRouter = (0, express_1.Router)();
// ─── Schemas ────────────────────────────────────────────────────────────────
const registerSchema = zod_1.z.object({
    username: zod_1.z.string().min(3).max(150).regex(/^[\w.@+-]+$/),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8).max(128),
    firstName: zod_1.z.string().max(150).optional(),
    lastName: zod_1.z.string().max(150).optional(),
});
const loginSchema = zod_1.z.object({
    username: zod_1.z.string().min(1),
    password: zod_1.z.string().min(1),
    totpCode: zod_1.z.string().length(6).optional(),
});
const otpVerifySchema = zod_1.z.object({ token: zod_1.z.string().min(4) });
const totpVerifySchema = zod_1.z.object({ code: zod_1.z.string().length(6) });
const passwdResetRequestSchema = zod_1.z.object({ email: zod_1.z.string().email() });
const passwdResetConfirmSchema = zod_1.z.object({
    token: zod_1.z.string(),
    password: zod_1.z.string().min(8).max(128),
});
const refreshSchema = zod_1.z.object({ refreshToken: zod_1.z.string() });
// ─── Helpers ─────────────────────────────────────────────────────────────────
function generateOtp() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
function signAccessToken(userId, isStaff, isSuperuser) {
    return jsonwebtoken_1.default.sign({ sub: userId, isStaff, isSuperuser }, env_1.env.JWT_SECRET, {
        expiresIn: env_1.env.JWT_ACCESS_EXPIRES_IN,
        jwtid: crypto_1.default.randomUUID(),
    });
}
function signRefreshToken(userId) {
    return jsonwebtoken_1.default.sign({ sub: userId }, env_1.env.JWT_REFRESH_SECRET, {
        expiresIn: env_1.env.JWT_REFRESH_EXPIRES_IN,
        jwtid: crypto_1.default.randomUUID(),
    });
}
function getOtpExpiry() {
    return new Date(Date.now() + env_1.env.OTP_EXPIRES_MINUTES * 60 * 1000);
}
// ─── Routes ──────────────────────────────────────────────────────────────────
/**
 * POST /api/auth/register
 */
exports.authRouter.post("/register", async (req, res) => {
    const body = registerSchema.parse(req.body);
    // Check duplicate username/email
    const [existing] = await db_1.db
        .select({ id: schema_1.users.id })
        .from(schema_1.users)
        .where((0, drizzle_orm_1.eq)(schema_1.users.username, body.username))
        .limit(1);
    if (existing)
        throw new errorHandler_1.ConflictError("Username already taken");
    const [existingEmail] = await db_1.db
        .select({ id: schema_1.users.id })
        .from(schema_1.users)
        .where((0, drizzle_orm_1.eq)(schema_1.users.email, body.email))
        .limit(1);
    if (existingEmail)
        throw new errorHandler_1.ConflictError("Email already registered");
    const hashedPassword = await bcryptjs_1.default.hash(body.password, 12);
    const totpSecret = speakeasy_1.default.generateSecret().base32;
    const [user] = await db_1.db
        .insert(schema_1.users)
        .values({
        username: body.username,
        email: body.email,
        password: hashedPassword,
        firstName: body.firstName || "",
        lastName: body.lastName || "",
        totpSecret,
    })
        .returning();
    // Send welcome + OTP
    const otp = generateOtp();
    await db_1.db.insert(schema_1.otpTokens).values({
        userId: user.id,
        token: otp,
        purpose: "email_verification",
        expiresAt: getOtpExpiry(),
    });
    logger_1.logger.info("Generated OTP for Registration:", { otp, email: user.email });
    (0, email_1.sendEmail)(user.email, "Verify your Revel account", (0, email_1.buildOtpEmail)(user.preferredName || user.username, otp, "Email Verification")).catch((e) => logger_1.logger.error("Failed to send welcome email", { e }));
    res.status(201).json({ message: "Account created. Check your email to verify." });
});
/**
 * POST /api/auth/login
 */
exports.authRouter.post("/login", async (req, res) => {
    const body = loginSchema.parse(req.body);
    const [user] = await db_1.db
        .select()
        .from(schema_1.users)
        .where((0, drizzle_orm_1.eq)(schema_1.users.username, body.username))
        .limit(1);
    if (!user || !user.isActive)
        throw new errorHandler_1.AppError(401, "Invalid credentials");
    const passwordValid = await bcryptjs_1.default.compare(body.password, user.password);
    if (!passwordValid)
        throw new errorHandler_1.AppError(401, "Invalid credentials");
    // TOTP check
    if (user.totpActive) {
        if (!body.totpCode) {
            res.status(200).json({ requireTotp: true, message: "TOTP code required" });
            return;
        }
        const valid = speakeasy_1.default.totp.verify({
            secret: user.totpSecret,
            encoding: "base32",
            token: body.totpCode,
            window: 1,
        });
        if (!valid)
            throw new errorHandler_1.AppError(401, "Invalid TOTP code");
    }
    const accessToken = signAccessToken(user.id, user.isStaff, user.isSuperuser);
    const refreshToken = signRefreshToken(user.id);
    const decoded = jsonwebtoken_1.default.decode(refreshToken);
    await db_1.db.insert(schema_1.refreshTokens).values({
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(decoded.exp * 1000),
    });
    res.json({
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
            id: user.id,
            username: user.username,
            email: user.email,
            preferredName: user.preferredName,
            emailVerified: user.emailVerified,
            isStaff: user.isStaff,
            isSuperuser: user.isSuperuser,
        },
    });
});
/**
 * POST /api/auth/token/refresh
 */
exports.authRouter.post("/token/refresh", async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    let payload;
    try {
        payload = jsonwebtoken_1.default.verify(refreshToken, env_1.env.JWT_REFRESH_SECRET);
    }
    catch {
        throw new errorHandler_1.AppError(401, "Invalid or expired refresh token");
    }
    const [stored] = await db_1.db
        .select()
        .from(schema_1.refreshTokens)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.refreshTokens.token, refreshToken), (0, drizzle_orm_1.eq)(schema_1.refreshTokens.userId, payload.sub)))
        .limit(1);
    if (!stored || stored.revokedAt)
        throw new errorHandler_1.AppError(401, "Refresh token revoked");
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, payload.sub)).limit(1);
    if (!user || !user.isActive)
        throw new errorHandler_1.AppError(401, "User not found");
    const newAccessToken = signAccessToken(user.id, user.isStaff, user.isSuperuser);
    res.json({ access_token: newAccessToken });
});
/**
 * POST /api/auth/logout
 */
exports.authRouter.post("/logout", auth_1.requireAuth, async (req, res) => {
    const { refreshToken } = zod_1.z.object({ refreshToken: zod_1.z.string().optional() }).parse(req.body);
    if (refreshToken) {
        await db_1.db
            .update(schema_1.refreshTokens)
            .set({ revokedAt: new Date() })
            .where((0, drizzle_orm_1.eq)(schema_1.refreshTokens.token, refreshToken));
    }
    res.json({ message: "Logged out successfully" });
});
/**
 * POST /api/auth/otp/request
 * Request email OTP for verification
 */
exports.authRouter.post("/otp/request", auth_1.requireAuth, auth_1.loadUser, async (req, res) => {
    const user = req.user;
    const purpose = req.body.purpose || "email_verification";
    const [dbUser] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, user.id)).limit(1);
    if (!dbUser)
        throw new errorHandler_1.NotFoundError("User");
    const otp = generateOtp();
    // Invalidate previous OTPs for same purpose
    await db_1.db
        .update(schema_1.otpTokens)
        .set({ usedAt: new Date() })
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.otpTokens.userId, user.id), (0, drizzle_orm_1.eq)(schema_1.otpTokens.purpose, purpose)));
    await db_1.db.insert(schema_1.otpTokens).values({
        userId: user.id,
        token: otp,
        purpose,
        expiresAt: getOtpExpiry(),
    });
    logger_1.logger.info("Generated OTP for Request:", { otp, email: dbUser.email, purpose });
    await (0, email_1.sendEmail)(dbUser.email, `Your ${env_1.env.SITE_NAME} verification code`, (0, email_1.buildOtpEmail)(dbUser.preferredName || dbUser.username, otp, "Email Verification"));
    res.json({ message: "OTP sent to your email" });
});
/**
 * POST /api/auth/otp/verify
 */
exports.authRouter.post("/otp/verify", auth_1.requireAuth, async (req, res) => {
    const { token } = otpVerifySchema.parse(req.body);
    const userId = req.user.id;
    const [otp] = await db_1.db
        .select()
        .from(schema_1.otpTokens)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.otpTokens.userId, userId), (0, drizzle_orm_1.eq)(schema_1.otpTokens.token, token), (0, drizzle_orm_1.eq)(schema_1.otpTokens.purpose, "email_verification")))
        .limit(1);
    if (!otp || otp.usedAt || otp.expiresAt < new Date()) {
        throw new errorHandler_1.AppError(400, "Invalid or expired OTP");
    }
    await db_1.db.update(schema_1.otpTokens).set({ usedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.otpTokens.id, otp.id));
    await db_1.db.update(schema_1.users).set({ emailVerified: true }).where((0, drizzle_orm_1.eq)(schema_1.users.id, userId));
    res.json({ message: "Email verified successfully" });
});
/**
 * GET /api/auth/totp/setup
 */
exports.authRouter.get("/totp/setup", auth_1.requireAuth, auth_1.loadUser, async (req, res) => {
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id)).limit(1);
    if (!user)
        throw new errorHandler_1.NotFoundError("User");
    const otpauthUrl = speakeasy_1.default.otpauthURL({
        secret: user.totpSecret,
        label: `${env_1.env.TOTP_ISSUER}:${user.email}`,
        issuer: env_1.env.TOTP_ISSUER,
        encoding: "base32",
    });
    const qrCodeDataUrl = await qrcode_1.default.toDataURL(otpauthUrl);
    res.json({ secret: user.totpSecret, qrCode: qrCodeDataUrl, otpauthUrl });
});
/**
 * POST /api/auth/totp/verify
 */
exports.authRouter.post("/totp/verify", auth_1.requireAuth, async (req, res) => {
    const { code } = totpVerifySchema.parse(req.body);
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id)).limit(1);
    if (!user)
        throw new errorHandler_1.NotFoundError("User");
    const valid = speakeasy_1.default.totp.verify({
        secret: user.totpSecret,
        encoding: "base32",
        token: code,
        window: 1,
    });
    if (!valid)
        throw new errorHandler_1.AppError(400, "Invalid TOTP code");
    await db_1.db.update(schema_1.users).set({ totpActive: true }).where((0, drizzle_orm_1.eq)(schema_1.users.id, user.id));
    res.json({ message: "TOTP enabled successfully" });
});
/**
 * POST /api/auth/totp/disable
 */
exports.authRouter.post("/totp/disable", auth_1.requireAuth, async (req, res) => {
    const { code } = totpVerifySchema.parse(req.body);
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.id, req.user.id)).limit(1);
    if (!user)
        throw new errorHandler_1.NotFoundError("User");
    const valid = speakeasy_1.default.totp.verify({
        secret: user.totpSecret,
        encoding: "base32",
        token: code,
        window: 1,
    });
    if (!valid)
        throw new errorHandler_1.AppError(400, "Invalid TOTP code");
    const newSecret = speakeasy_1.default.generateSecret().base32;
    await db_1.db.update(schema_1.users).set({ totpActive: false, totpSecret: newSecret }).where((0, drizzle_orm_1.eq)(schema_1.users.id, user.id));
    res.json({ message: "TOTP disabled" });
});
/**
 * POST /api/auth/password-reset/request
 */
exports.authRouter.post("/password-reset/request", async (req, res) => {
    const { email } = passwdResetRequestSchema.parse(req.body);
    const [user] = await db_1.db.select().from(schema_1.users).where((0, drizzle_orm_1.eq)(schema_1.users.email, email)).limit(1);
    if (user && user.isActive) {
        const token = crypto_1.default.randomBytes(32).toString("hex");
        await db_1.db
            .update(schema_1.otpTokens)
            .set({ usedAt: new Date() })
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.otpTokens.userId, user.id), (0, drizzle_orm_1.eq)(schema_1.otpTokens.purpose, "password_reset")));
        await db_1.db.insert(schema_1.otpTokens).values({
            userId: user.id,
            token,
            purpose: "password_reset",
            expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        });
        const resetUrl = `${env_1.env.FRONTEND_URL}/password-reset?token=${token}&userId=${user.id}`;
        await (0, email_1.sendEmail)(user.email, "Reset your Revel password", (0, email_1.buildPasswordResetEmail)(user.preferredName || user.username, resetUrl));
    }
    // Always return 200 to prevent username enumeration
    res.json({ message: "If that email is registered, a reset link has been sent." });
});
/**
 * POST /api/auth/password-reset/confirm
 */
exports.authRouter.post("/password-reset/confirm", async (req, res) => {
    const { token, password } = passwdResetConfirmSchema.parse(req.body);
    const [otp] = await db_1.db
        .select()
        .from(schema_1.otpTokens)
        .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.otpTokens.token, token), (0, drizzle_orm_1.eq)(schema_1.otpTokens.purpose, "password_reset")))
        .limit(1);
    if (!otp || otp.usedAt || otp.expiresAt < new Date()) {
        throw new errorHandler_1.AppError(400, "Invalid or expired reset token");
    }
    const hashed = await bcryptjs_1.default.hash(password, 12);
    await db_1.db.update(schema_1.users).set({ password: hashed }).where((0, drizzle_orm_1.eq)(schema_1.users.id, otp.userId));
    await db_1.db.update(schema_1.otpTokens).set({ usedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.otpTokens.id, otp.id));
    // Revoke all refresh tokens
    await db_1.db.update(schema_1.refreshTokens).set({ revokedAt: new Date() }).where((0, drizzle_orm_1.eq)(schema_1.refreshTokens.userId, otp.userId));
    res.json({ message: "Password reset successfully" });
});
//# sourceMappingURL=routes.js.map