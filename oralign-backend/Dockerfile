# Build speed (scripts/deploy.sh runs this on the VPS):
#   • every `npm ci` keeps npm's download cache in a BuildKit cache mount,
#     so a changed package-lock.json re-installs from disk, not the network;
#     /root/.cache keeps the ~80 MB ffmpeg binary that ffmpeg-static's
#     install script would otherwise fetch from GitHub twice per build;
#   • the unit tests run in their own stage, side by side with the compile,
#     instead of before it.

# ─── Stage 1: Source ─────────────────────────────────────────────────────────
# Installs ALL deps, generates the Prisma client, copies the sources.
FROM node:22-alpine AS source

WORKDIR /app

COPY package*.json ./
# `--legacy-peer-deps` mirrors the local `npm install` flag we used to
# add @nestjs/event-emitter under NestJS 11 — without it `npm ci` will
# refuse to install on a lockfile that resolved peer conflicts via
# the legacy strategy.
RUN --mount=type=cache,id=oralign-npm,target=/root/.npm \
    --mount=type=cache,id=oralign-dl-cache,target=/root/.cache \
    npm ci --legacy-peer-deps --prefer-offline --no-audit --no-fund

# Prisma config + schema must exist before generate
COPY prisma.config.ts ./
COPY prisma ./prisma/
# DATABASE_URL dummy: prisma generate only needs schema, not a live DB
RUN DATABASE_URL="postgresql://u:p@localhost:5432/db" npx prisma generate

# CACHE_BUST invalidates COPY+build when source hash is unchanged but stale.
# Pass: docker compose build --build-arg CACHE_BUST=$(date +%s) backend
ARG CACHE_BUST=1
RUN echo "CACHE_BUST=$CACHE_BUST" > /tmp/cache-bust.txt

COPY . .

# ─── Stage 2: Unit tests ─────────────────────────────────────────────────────
# The tests gate the image: a broken access rule / guard / error mapping
# must never produce a deployable build (no DB needed). The runtime stage
# copies the marker below, so the image cannot be built when a test fails,
# but this stage runs at the same time as the compile in stage 3.
FROM source AS tests
RUN npx jest --ci --silent && touch /tmp/unit-tests-passed

# ─── Stage 3: Builder ────────────────────────────────────────────────────────
FROM source AS builder
RUN npm run build

# ─── Stage 4: Production dependencies ────────────────────────────────────────
# Fresh install of production deps only — no TypeScript, @swc, jest, etc.
FROM node:22-alpine AS prod-deps

WORKDIR /app

COPY package*.json ./
RUN --mount=type=cache,id=oralign-npm,target=/root/.npm \
    --mount=type=cache,id=oralign-dl-cache,target=/root/.cache \
    npm ci --omit=dev --legacy-peer-deps --prefer-offline --no-audit --no-fund

# ─── Stage 5: Runtime ────────────────────────────────────────────────────────
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

RUN apk add --no-cache \
    chromium \
    dumb-init \
    fontconfig \
    font-noto-arabic \
    ttf-dejavu

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Create upload directories before switching user so the volume mount
# inherits correct ownership on first initialisation.
RUN mkdir -p /app/uploads/avatars && \
    chown -R nodejs:nodejs /app/uploads

# Proof that the unit tests passed (see stage 2).
COPY --from=tests /tmp/unit-tests-passed /tmp/unit-tests-passed
# Production node_modules (no devDeps)
COPY --from=prod-deps --chown=nodejs:nodejs /app/node_modules ./node_modules
# Generated Prisma client (created in builder, not in prod-deps)
COPY --from=builder --chown=nodejs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
# Compiled application
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./
# Prisma schema + migrations needed for `prisma migrate deploy`
COPY --from=builder --chown=nodejs:nodejs /app/prisma ./prisma/
# Runtime assets used by generated documents, including optional PDF fonts.
COPY --from=builder --chown=nodejs:nodejs /app/assets ./assets/
# Migration bootstrap supports both fresh databases and legacy local/hosted
# databases that were historically maintained with `prisma db push`.
COPY --from=builder --chown=nodejs:nodejs /app/scripts ./scripts/
# Prisma 7 requires prisma.config.ts in the working directory for migrate deploy.
# Prisma has a built-in TypeScript executor so the .ts source works directly.
COPY --from=builder --chown=nodejs:nodejs /app/prisma.config.ts ./prisma.config.ts

USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/api/health',r=>{process.exit(r.statusCode===200?0:1)}).on('error',()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
# Apply checked-in, forward-only migrations before starting the application.
CMD ["sh", "-c", "node ./scripts/migrate.mjs && node dist/src/main"]
