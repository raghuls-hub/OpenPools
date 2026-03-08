"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
exports.buildOtpEmail = buildOtpEmail;
exports.buildWelcomeEmail = buildWelcomeEmail;
exports.buildPasswordResetEmail = buildPasswordResetEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../config/env");
const logger_1 = require("./logger");
const transporter = nodemailer_1.default.createTransport({
    host: env_1.env.SMTP_HOST,
    port: env_1.env.SMTP_PORT,
    auth: env_1.env.SMTP_USER ? { user: env_1.env.SMTP_USER, pass: env_1.env.SMTP_PASS } : undefined,
    secure: env_1.env.SMTP_PORT === 465,
});
async function sendEmail(to, subject, html) {
    try {
        await transporter.sendMail({ from: env_1.env.EMAIL_FROM, to, subject, html });
        logger_1.logger.info("Email sent", { to, subject });
    }
    catch (err) {
        logger_1.logger.error("Failed to send email", { to, subject, err });
        // Soft fail to prevent application crashing or blocking user creation during dev
    }
}
function buildOtpEmail(name, otp, purpose) {
    return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#6366f1">Revel — ${purpose}</h2>
      <p>Hi ${name || "there"},</p>
      <p>Your one-time code is:</p>
      <div style="font-size:32px;letter-spacing:8px;font-weight:bold;padding:16px;background:#f1f5f9;border-radius:8px;text-align:center">
        ${otp}
      </div>
      <p style="color:#64748b;font-size:13px">This code expires in ${env_1.env.OTP_EXPIRES_MINUTES} minutes. Do not share it with anyone.</p>
    </div>
  `;
}
function buildWelcomeEmail(name) {
    return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#6366f1">Welcome to Revel, ${name || "there"}!</h2>
      <p>Your account has been created successfully.</p>
      <p>Please verify your email to unlock all features.</p>
    </div>
  `;
}
function buildPasswordResetEmail(name, resetUrl) {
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
//# sourceMappingURL=email.js.map