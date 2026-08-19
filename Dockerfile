# Multi-stage Dockerfile optimized for Google Cloud Run
# Stage 1: Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency manifests first to leverage Docker layer caching
COPY package.json package-lock.json* bun.lock* ./

# Install all dependencies (including devDependencies required for building Vite & esbuild)
RUN npm ci || npm install

# Copy source code and build configs
COPY tsconfig.json vite.config.ts index.html metadata.json ./
COPY src ./src
COPY server ./server
COPY server.ts ./server.ts

# Build the React frontend SPA into dist/ and bundle the Express server into dist/server.cjs
RUN npm run build

# Stage 2: Production runner stage
FROM node:20-alpine AS runner

WORKDIR /app

# Set production environment
ENV NODE_ENV=production

# Copy package manifests and install production-only dependencies
COPY package.json package-lock.json* bun.lock* ./
RUN npm ci --omit=dev || npm install --omit=dev

# Copy compiled artifacts from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/metadata.json ./metadata.json

# Expose default Cloud Run container port
EXPOSE 8080

# Cloud Run injects the PORT environment variable at runtime.
# Start the production server using the existing package.json start script.
CMD ["npm", "start"]
