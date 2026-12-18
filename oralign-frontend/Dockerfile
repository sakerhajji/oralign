# ─── Stage 1: Builder ────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

# NEXT_PUBLIC_* vars are baked into the JS bundle at build time, not runtime.
# Pass the correct value here so API calls go to the right host/port.
ARG NEXT_PUBLIC_API_URL=http://localhost:3000/api
ARG NEXT_PUBLIC_APP_NAME=Oralign
ARG NEXT_PUBLIC_APP_URL=http://localhost:3001
# The API as reached from inside the cluster (e.g. http://backend:3000/api);
# next.config.ts proxies /uploads to it. Empty → the public URL is used.
ARG API_INTERNAL_URL=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV API_INTERNAL_URL=$API_INTERNAL_URL

COPY package*.json ./
# npm's download cache lives in a BuildKit cache mount: a changed
# package-lock.json re-installs from disk, not the network.
RUN --mount=type=cache,id=oralign-npm-frontend,target=/root/.npm \
    npm ci --prefer-offline --no-audit --no-fund

# CACHE_BUST is an opaque token used to invalidate the source-copy layer
# (and everything after it) on demand, while preserving the npm ci cache.
# Pass a new value to force a fresh `next build` even when BuildKit
# thinks the source hash is unchanged:
#   docker compose build --build-arg CACHE_BUST=$(date +%s) frontend
ARG CACHE_BUST=1
RUN echo "CACHE_BUST=$CACHE_BUST" > /tmp/cache-bust.txt

COPY . .
# No telemetry call from the build either (the runtime stage already sets it).
ENV NEXT_TELEMETRY_DISABLED=1
# .next/cache holds Turbopack's build cache (on by default since Next 16).
# Keeping it in a cache mount lets the next deploy recompile only what
# changed instead of the whole site. It never ends up in the image.
RUN --mount=type=cache,id=oralign-next-cache,target=/app/.next/cache,sharing=locked \
    npm run build

# ─── Stage 2: Runtime ────────────────────────────────────────────────────────
# next build --output=standalone copies only what the server actually needs.
# No full node_modules required — drops image from ~1.4 GB to ~250 MB.
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

RUN apk add --no-cache dumb-init

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Standalone server + its trimmed node_modules
COPY --from=builder --chown=nodejs:nodejs /app/.next/standalone ./
# Static assets served by the standalone server
COPY --from=builder --chown=nodejs:nodejs /app/.next/static ./.next/static
# Public assets (images, fonts, etc.)
COPY --from=builder --chown=nodejs:nodejs /app/public ./public

USER nodejs

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3001',r=>{process.exit(r.statusCode<500?0:1)}).on('error',()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
# Standalone output puts server.js at the root of the standalone dir
CMD ["node", "server.js"]
