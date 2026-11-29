# syntax=docker/dockerfile:1
#
# Multi-stage Alpine build for the SolutionBridge Express API (port 8081).
#   deps      → full dependency install (needs devDeps to compile TypeScript)
#   build     → tsc → dist/ (+ EJS views copied by the build script)
#   prod-deps → production-only node_modules for a lean runtime image
#   runtime   → Alpine + Chromium (puppeteer-core quotation PDFs), non-root
#
# The image is DB-less: it connects to the `postgres` service at runtime,
# auto-creates the database if absent and runs TypeORM migrations on boot.

########################  deps  ########################
FROM node:20-alpine AS deps
WORKDIR /app
# Copy lockfile when present for a reproducible `npm ci`; fall back to install.
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

########################  build  #######################
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Produces dist/ and copies src/views → dist/views (see package.json build).
RUN npm run build

######################  prod-deps  #####################
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

######################  runtime  #######################
FROM node:20-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8081 \
    HOME=/home/node \
    # puppeteer-core drives the system Chromium installed below (no bundled
    # download). pdf.ts already passes --no-sandbox/--disable-dev-shm-usage.
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Chromium + fonts required to render the branded quotation PDFs. wget backs
# the container HEALTHCHECK.
RUN apk add --no-cache \
      chromium \
      nss \
      freetype \
      harfbuzz \
      ca-certificates \
      ttf-freefont \
      wget \
  && rm -rf /var/cache/apk/*

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

# Drop to the unprivileged user shipped with the node image.
USER node

EXPOSE 8081

# start_period covers Chromium install warmup + waiting on Postgres + migrations.
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8081/health >/dev/null 2>&1 || exit 1

CMD ["node", "dist/index.js"]
