import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { z } from "zod";
import { eq, and, gt } from "drizzle-orm";
import speakeasy from "speakeasy";
import qrcode from "qrcode";
import { db } from "../../db";
import { users, otpTokens, refreshTokens } from "../../db/schema";
import { env } from "../../config/env";
import { requireAuth, loadUser } from "../../middleware/auth";
import { AppError, NotFoundError, ConflictError, ValidationError } from "../../middleware/errorHandler";
import { sendEmail, buildOtpEmail, buildWelcomeEmail, buildPasswordResetEmail } from "../../utils/email";
import { logger } from "../../utils/logger";

export const authRouter = Router();

// ─── Schemas ────────────────────────────────────────────────────────────────
const registerSchema = z.object({
  username: z.string().min(3).max(150).regex(/^[\w.@+-]+$/),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  firstName: z.string().max(150).optional(),
  lastName: z.string().max(150).optional(),
});

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  totpCode: z.string().length(6).optional(),
});

const otpVerifySchema = z.object({ token: z.string().min(4) });
const totpVerifySchema = z.object({ code: z.string().length(6) });
const passwdResetRequestSchema = z.object({ email: z.string().email() });
const passwdResetConfirmSchema = z.object({
  token: z.string(),
  password: z.string().min(8).max(128),
});
const refreshSchema = z.object({ refreshToken: z.string() });

// ─── Helpers ─────────────────────────────────────────────────────────────────
function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function signAccessToken(userId: string, isStaff: boolean, isSuperuser: boolean): string {
  return jwt.sign({ sub: userId, isStaff, isSuperuser }, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as any,
    jwtid: crypto.randomUUID(),
  });
}

function signRefreshToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as any,
    jwtid: crypto.randomUUID(),
  });
}

function getOtpExpiry(): Date {
  return new Date(Date.now() + env.OTP_EXPIRES_MINUTES * 60 * 1000);
}

// ─── Routes ──────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 */
authRouter.post("/register", async (req: Request, res: Response) => {
  const body = registerSchema.parse(req.body);

  // Check duplicate username/email
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, body.username))
    .limit(1);
  if (existing) throw new ConflictError("Username already taken");

  const [existingEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, body.email))
    .limit(1);
  if (existingEmail) throw new ConflictError("Email already registered");

  const hashedPassword = await bcrypt.hash(body.password, 12);
  const totpSecret = speakeasy.generateSecret().base32;

  const [user] = await db
    .insert(users)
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
  await db.insert(otpTokens).values({
    userId: user.id,
    token: otp,
    purpose: "email_verification",
    expiresAt: getOtpExpiry(),
  });

  logger.info("Generated OTP for Registration:", { otp, email: user.email });

  sendEmail(user.email, "Verify your Revel account", buildOtpEmail(user.preferredName || user.username, otp, "Email Verification")).catch(
    (e) => logger.error("Failed to send welcome email", { e })
  );

  res.status(201).json({ message: "Account created. Check your email to verify." });
});

/**
 * POST /api/auth/login
 */
authRouter.post("/login", async (req: Request, res: Response) => {
  const body = loginSchema.parse(req.body);

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, body.username))
    .limit(1);

  if (!user || !user.isActive) throw new AppError(401, "Invalid credentials");

  const passwordValid = await bcrypt.compare(body.password, user.password);
  if (!passwordValid) throw new AppError(401, "Invalid credentials");

  // TOTP check
  if (user.totpActive) {
    if (!body.totpCode) {
      res.status(200).json({ requireTotp: true, message: "TOTP code required" });
      return;
    }
    const valid = speakeasy.totp.verify({
      secret: user.totpSecret,
      encoding: "base32",
      token: body.totpCode,
      window: 1,
    });
    if (!valid) throw new AppError(401, "Invalid TOTP code");
  }

  const accessToken = signAccessToken(user.id, user.isStaff, user.isSuperuser);
  const refreshToken = signRefreshToken(user.id);

  const decoded = jwt.decode(refreshToken) as { exp: number };
  await db.insert(refreshTokens).values({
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
authRouter.post("/token/refresh", async (req: Request, res: Response) => {
  const { refreshToken } = refreshSchema.parse(req.body);

  let payload: { sub: string };
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub: string };
  } catch {
    throw new AppError(401, "Invalid or expired refresh token");
  }

  const [stored] = await db
    .select()
    .from(refreshTokens)
    .where(and(eq(refreshTokens.token, refreshToken), eq(refreshTokens.userId, payload.sub)))
    .limit(1);

  if (!stored || stored.revokedAt) throw new AppError(401, "Refresh token revoked");

  const [user] = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
  if (!user || !user.isActive) throw new AppError(401, "User not found");

  const newAccessToken = signAccessToken(user.id, user.isStaff, user.isSuperuser);
  res.json({ access_token: newAccessToken });
});

/**
 * POST /api/auth/logout
 */
authRouter.post("/logout", requireAuth, async (req: Request, res: Response) => {
  const { refreshToken } = z.object({ refreshToken: z.string().optional() }).parse(req.body);
  if (refreshToken) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.token, refreshToken));
  }
  res.json({ message: "Logged out successfully" });
});

/**
 * POST /api/auth/otp/request
 * Request email OTP for verification
 */
authRouter.post("/otp/request", requireAuth, loadUser, async (req: Request, res: Response) => {
  const user = req.user!;
  const purpose = (req.body.purpose as string) || "email_verification";

  const [dbUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  if (!dbUser) throw new NotFoundError("User");

  const otp = generateOtp();
  // Invalidate previous OTPs for same purpose
  await db
    .update(otpTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(otpTokens.userId, user.id), eq(otpTokens.purpose, purpose)));

  await db.insert(otpTokens).values({
    userId: user.id,
    token: otp,
    purpose,
    expiresAt: getOtpExpiry(),
  });

  logger.info("Generated OTP for Request:", { otp, email: dbUser.email, purpose });

  await sendEmail(dbUser.email, `Your ${env.SITE_NAME} verification code`, buildOtpEmail(dbUser.preferredName || dbUser.username, otp, "Email Verification"));
  res.json({ message: "OTP sent to your email" });
});

/**
 * POST /api/auth/otp/verify
 */
authRouter.post("/otp/verify", requireAuth, async (req: Request, res: Response) => {
  const { token } = otpVerifySchema.parse(req.body);
  const userId = req.user!.id;

  const [otp] = await db
    .select()
    .from(otpTokens)
    .where(
      and(
        eq(otpTokens.userId, userId),
        eq(otpTokens.token, token),
        eq(otpTokens.purpose, "email_verification")
      )
    )
    .limit(1);

  if (!otp || otp.usedAt || otp.expiresAt < new Date()) {
    throw new AppError(400, "Invalid or expired OTP");
  }

  await db.update(otpTokens).set({ usedAt: new Date() }).where(eq(otpTokens.id, otp.id));
  await db.update(users).set({ emailVerified: true }).where(eq(users.id, userId));

  res.json({ message: "Email verified successfully" });
});

/**
 * GET /api/auth/totp/setup
 */
authRouter.get("/totp/setup", requireAuth, loadUser, async (req: Request, res: Response) => {
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
  if (!user) throw new NotFoundError("User");

  const otpauthUrl = speakeasy.otpauthURL({
    secret: user.totpSecret,
    label: `${env.TOTP_ISSUER}:${user.email}`,
    issuer: env.TOTP_ISSUER,
    encoding: "base32",
  });

  const qrCodeDataUrl = await qrcode.toDataURL(otpauthUrl);
  res.json({ secret: user.totpSecret, qrCode: qrCodeDataUrl, otpauthUrl });
});

/**
 * POST /api/auth/totp/verify
 */
authRouter.post("/totp/verify", requireAuth, async (req: Request, res: Response) => {
  const { code } = totpVerifySchema.parse(req.body);
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
  if (!user) throw new NotFoundError("User");

  const valid = speakeasy.totp.verify({
    secret: user.totpSecret,
    encoding: "base32",
    token: code,
    window: 1,
  });
  if (!valid) throw new AppError(400, "Invalid TOTP code");

  await db.update(users).set({ totpActive: true }).where(eq(users.id, user.id));
  res.json({ message: "TOTP enabled successfully" });
});

/**
 * POST /api/auth/totp/disable
 */
authRouter.post("/totp/disable", requireAuth, async (req: Request, res: Response) => {
  const { code } = totpVerifySchema.parse(req.body);
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.id)).limit(1);
  if (!user) throw new NotFoundError("User");

  const valid = speakeasy.totp.verify({
    secret: user.totpSecret,
    encoding: "base32",
    token: code,
    window: 1,
  });
  if (!valid) throw new AppError(400, "Invalid TOTP code");

  const newSecret = speakeasy.generateSecret().base32;
  await db.update(users).set({ totpActive: false, totpSecret: newSecret }).where(eq(users.id, user.id));
  res.json({ message: "TOTP disabled" });
});

/**
 * POST /api/auth/password-reset/request
 */
authRouter.post("/password-reset/request", async (req: Request, res: Response) => {
  const { email } = passwdResetRequestSchema.parse(req.body);
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (user && user.isActive) {
    const token = crypto.randomBytes(32).toString("hex");
    await db
      .update(otpTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(otpTokens.userId, user.id), eq(otpTokens.purpose, "password_reset")));

    await db.insert(otpTokens).values({
      userId: user.id,
      token,
      purpose: "password_reset",
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    const resetUrl = `${env.FRONTEND_URL}/password-reset?token=${token}&userId=${user.id}`;
    await sendEmail(user.email, "Reset your Revel password", buildPasswordResetEmail(user.preferredName || user.username, resetUrl));
  }

  // Always return 200 to prevent username enumeration
  res.json({ message: "If that email is registered, a reset link has been sent." });
});

/**
 * POST /api/auth/password-reset/confirm
 */
authRouter.post("/password-reset/confirm", async (req: Request, res: Response) => {
  const { token, password } = passwdResetConfirmSchema.parse(req.body);

  const [otp] = await db
    .select()
    .from(otpTokens)
    .where(and(eq(otpTokens.token, token), eq(otpTokens.purpose, "password_reset")))
    .limit(1);

  if (!otp || otp.usedAt || otp.expiresAt < new Date()) {
    throw new AppError(400, "Invalid or expired reset token");
  }

  const hashed = await bcrypt.hash(password, 12);
  await db.update(users).set({ password: hashed }).where(eq(users.id, otp.userId));
  await db.update(otpTokens).set({ usedAt: new Date() }).where(eq(otpTokens.id, otp.id));
  // Revoke all refresh tokens
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, otp.userId));

  res.json({ message: "Password reset successfully" });
});
