# syntax=docker/dockerfile:1

FROM node:24-alpine AS base
WORKDIR /app

# ---- ติดตั้ง dependencies ----
FROM base AS deps
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# ---- build ----
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- runtime ----
FROM base AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# postgresql-client ใช้สำหรับ backup/restore ในหน้าแอดมิน
RUN apk add --no-cache postgresql17-client
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
RUN mkdir -p /app/uploads && chown -R 1001:1001 /app/uploads

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# เซิร์ฟเวอร์ WebSocket สำหรับหน้า dev (สถานะระบบเรียลไทม์)
COPY --from=builder --chown=nextjs:nodejs /app/ws-server.mjs ./ws-server.mjs
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/ws ./node_modules/ws
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/pg ./node_modules/pg

USER nextjs
EXPOSE 3000
CMD ["sh", "-c", "node ws-server.mjs & exec node server.js"]
