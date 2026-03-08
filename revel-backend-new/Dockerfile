# ─── Builder Stage ──────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source and compile TypeScript
COPY tsconfig.json drizzle.config.ts ./
COPY src ./src
RUN npm run build

# ─── Production Stage ───────────────────────────────────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app

ENV NODE_ENV=production

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy compiled output
COPY --from=builder /app/dist ./dist

# Copy drizzle migrations
COPY --from=builder /app/src/db/migrations ./src/db/migrations

# Non-root user for security
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3001

# Run migrations then start server
CMD ["sh", "-c", "npx drizzle-kit migrate && node dist/index.js"]
