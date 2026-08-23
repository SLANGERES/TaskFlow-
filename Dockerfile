# Base build stage
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate

# Compile TypeScript
FROM base AS builder
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Production runtime stage for the API
FROM node:20-alpine AS api
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY --from=base /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=base /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/dist ./dist
EXPOSE 4000
CMD ["node", "dist/server.js"]

# Production runtime stage for the Worker
FROM node:20-alpine AS worker
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY --from=base /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=base /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/dist ./dist
CMD ["node", "dist/worker.js"]
