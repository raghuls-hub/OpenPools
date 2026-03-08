import nodemailer from "nodemailer";
import { env } from "../config/env";
import { logger } from "./logger";

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  secure: env.SMTP_PORT === 465,
});

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  try {
    await transporter.sendMail({ from: env.EMAIL_FROM, to, subject, html });
    logger.info("Email sent", { to, subject });
  } catch (err) {
    logger.error("Failed to send email", { to, subject, err });
    // Soft fail to prevent application crashing or blocking user creation during dev
  }
}

export function buildOtpEmail(name: string, otp: string, purpose: string): string {
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#6366f1">Revel — ${purpose}</h2>
      <p>Hi ${name || "there"},</p>
      <p>Your one-time code is:</p>
      <div style="font-size:32px;letter-spacing:8px;font-weight:bold;padding:16px;background:#f1f5f9;border-radius:8px;text-align:center">
        ${otp}
      </div>
      <p style="color:#64748b;font-size:13px">This code expires in ${env.OTP_EXPIRES_MINUTES} minutes. Do not share it with anyone.</p>
    </div>
  `;
}

export function buildWelcomeEmail(name: string): string {
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#6366f1">Welcome to Revel, ${name || "there"}!</h2>
      <p>Your account has been created successfully.</p>
      <p>Please verify your email to unlock all features.</p>
    </div>
  `;
}

export function buildPasswordResetEmail(name: string, resetUrl: string): string {
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#6366f1">Password Reset</h2>
      <p>Hi ${name || "there"},</p>
      <p>Click the link below to reset your password. This link expires in 15 minutes.</p>
      <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:#fff;border-radius:6px;text-decoration:none">Reset Password</a>
      <p style="color:#64748b;font-size:13px">If you didn't request this, you can safely ignore this email.</p>
    </div>
  `;
}
