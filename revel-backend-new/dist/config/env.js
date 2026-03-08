"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isProd = exports.isDev = exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
function required(key) {
    const value = process.env[key];
    if (!value)
        throw new Error(`Missing required env var: ${key}`);
    return value;
}
function optional(key, defaultValue) {
    return process.env[key] || defaultValue;
}
exports.env = {
    NODE_ENV: optional("NODE_ENV", "development"),
    PORT: parseInt(optional("PORT", "3001")),
    VERSION: optional("VERSION", "1.0.0"),
    SITE_NAME: optional("SITE_NAME", "Revel"),
    SITE_DOMAIN: optional("SITE_DOMAIN", "localhost"),
    FRONTEND_URL: optional("FRONTEND_URL", "http://localhost:3000"),
    CORS_ORIGINS: optional("CORS_ORIGINS", "http://localhost:3000,http://localhost:3002"),
    JWT_SECRET: optional("JWT_SECRET", "change-me-in-production-jwt-secret"),
    JWT_REFRESH_SECRET: optional("JWT_REFRESH_SECRET", "change-me-in-production-refresh-secret"),
    JWT_ACCESS_EXPIRES_IN: optional("JWT_ACCESS_EXPIRES_IN", "15m"),
    JWT_REFRESH_EXPIRES_IN: optional("JWT_REFRESH_EXPIRES_IN", "30d"),
    DB_HOST: optional("DB_HOST", "localhost"),
    DB_PORT: parseInt(optional("DB_PORT", "5432")),
    DB_NAME: optional("DB_NAME", "revel"),
    DB_USER: optional("DB_USER", "revel"),
    DB_PASSWORD: optional("DB_PASSWORD", "revel-password"),
    DB_MAX_CONNECTIONS: parseInt(optional("DB_MAX_CONNECTIONS", "20")),
    REDIS_HOST: optional("REDIS_HOST", "localhost"),
    REDIS_PORT: parseInt(optional("REDIS_PORT", "6379")),
    S3_ENDPOINT: optional("S3_ENDPOINT", "http://localhost:9000"),
    S3_ACCESS_KEY: optional("S3_ACCESS_KEY", "minioadmin"),
    S3_SECRET_KEY: optional("S3_SECRET_KEY", "minioadmin"),
    S3_BUCKET: optional("S3_BUCKET", "revel"),
    S3_REGION: optional("S3_REGION", "us-east-1"),
    S3_FORCE_PATH_STYLE: optional("S3_FORCE_PATH_STYLE", "true") === "true",
    SMTP_HOST: optional("SMTP_HOST", "localhost"),
    SMTP_PORT: parseInt(optional("SMTP_PORT", "1025")),
    SMTP_USER: optional("SMTP_USER", ""),
    SMTP_PASS: optional("SMTP_PASS", ""),
    EMAIL_FROM: optional("EMAIL_FROM", "noreply@letsrevel.io"),
    GOOGLE_CLIENT_ID: optional("GOOGLE_CLIENT_ID", ""),
    GOOGLE_CLIENT_SECRET: optional("GOOGLE_CLIENT_SECRET", ""),
    GOOGLE_CALLBACK_URL: optional("GOOGLE_CALLBACK_URL", "http://localhost:3001/api/auth/google/callback"),
    STRIPE_SECRET_KEY: optional("STRIPE_SECRET_KEY", "sk_test_placeholder"),
    STRIPE_PUBLISHABLE_KEY: optional("STRIPE_PUBLISHABLE_KEY", "pk_test_placeholder"),
    STRIPE_WEBHOOK_SECRET: optional("STRIPE_WEBHOOK_SECRET", "whsec_placeholder"),
    TOTP_ISSUER: optional("TOTP_ISSUER", "Revel"),
    OTP_EXPIRES_MINUTES: parseInt(optional("OTP_EXPIRES_MINUTES", "5")),
    NOTIFICATION_RETENTION_DAYS: parseInt(optional("NOTIFICATION_RETENTION_DAYS", "90")),
    TELEGRAM_BOT_TOKEN: optional("TELEGRAM_BOT_TOKEN", ""),
};
exports.isDev = exports.env.NODE_ENV === "development";
exports.isProd = exports.env.NODE_ENV === "production";
//# sourceMappingURL=env.js.map