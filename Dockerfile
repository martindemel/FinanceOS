# syntax=docker/dockerfile:1.7
# ----- 1. deps -----
FROM node:20-bookworm-slim AS deps
WORKDIR /app

ENV PUPPETEER_SKIP_DOWNLOAD=true

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.15.5 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod=false

# ----- 2. builder -----
FROM node:20-bookworm-slim AS builder
WORKDIR /app

ENV PUPPETEER_SKIP_DOWNLOAD=true

RUN corepack enable && corepack prepare pnpm@9.15.5 --activate

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build the Next standalone output
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

# ----- 3. runner -----
FROM node:20-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Chromium + the minimum set of libs puppeteer needs on Debian bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium \
      ca-certificates fonts-liberation fonts-dejavu-core \
      libasound2 libatk-bridge2.0-0 libatk1.0-0 libatspi2.0-0 \
      libcups2 libdbus-1-3 libdrm2 libgbm1 libglib2.0-0 \
      libnspr4 libnss3 libx11-6 libx11-xcb1 libxcb1 \
      libxcomposite1 libxdamage1 libxext6 libxfixes3 libxi6 \
      libxkbcommon0 libxrandr2 libxrender1 libxtst6 \
      libgtk-3-0 libpango-1.0-0 libu2f-udev wget xdg-utils \
    && rm -rf /var/lib/apt/lists/*

ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Non-root user (node image already has `node` uid 1000)
RUN mkdir -p /app/cache && chown -R node:node /app

# Copy standalone output
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# The prompts directory is loaded by fs.readFileSync at runtime — ensure it's present
COPY --from=builder --chown=node:node /app/src/prompts ./src/prompts
COPY --from=builder --chown=node:node /app/.env.example ./.env.example
COPY --from=builder --chown=node:node /app/scripts ./scripts

USER node

EXPOSE 3000

CMD ["node", "server.js"]
