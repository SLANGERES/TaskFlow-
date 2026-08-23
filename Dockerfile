# =========================
# Base
# =========================
FROM node:20-alpine AS base

RUN apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY prisma ./prisma

RUN npx prisma generate


# =========================
# Build TypeScript
# =========================
FROM base AS builder

COPY tsconfig.json ./
COPY src ./src

RUN npm run build


# =========================
# Worker
# =========================
FROM node:20-alpine AS worker

RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --omit=dev

COPY --from=base /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=base /app/node_modules/@prisma/client ./node_modules/@prisma/client

COPY --from=builder /app/dist ./dist

COPY prisma ./prisma

CMD ["node", "dist/worker.js"]


# =========================
# API
# =========================
FROM node:20-alpine AS api

RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --omit=dev

COPY --from=base /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=base /app/node_modules/@prisma/client ./node_modules/@prisma/client

COPY --from=builder /app/dist ./dist

COPY prisma ./prisma

EXPOSE 4000

CMD ["sh", "-c", "npx prisma db push && node dist/server.js"]