# Multi-stage Dockerfile for Medicine Availability Platform (MongoDB edition)
# Stage 1: Build Frontend Client
FROM node:22-alpine AS client-builder
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: Production Server Runner
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5000

# Install server dependencies
COPY server/package*.json ./server/
WORKDIR /app/server
RUN npm ci --only=production

# Copy server source code
COPY server/src ./src

# Copy built frontend assets from Stage 1 into client/dist
COPY --from=client-builder /app/client/dist /app/client/dist

EXPOSE 5000

CMD ["node", "src/server.js"]
