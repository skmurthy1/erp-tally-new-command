# syntax=docker/dockerfile:1
# Nexora Books — production image built by Coolify from this Dockerfile.
#
# The SQLite database is runtime state and lives on a mounted volume at
# /data/nexora.db (NEXORA_DB_PATH). The image itself never carries a database:
# the build uses a throwaway path under /app/.build, exactly like
# deploy/remote-deploy.sh does on the pm2 hosts.

FROM node:24-bookworm-slim AS build
WORKDIR /app
# better-sqlite3 is a native module: keep a toolchain so the build never depends
# on a prebuilt binary matching the image's Node ABI.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXORA_DB_PATH=/app/.build/nexora.db
RUN mkdir -p /app/.build && npm run build && rm -rf /app/.build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXORA_DB_PATH=/data/nexora.db
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/src/db ./src/db
COPY --from=build /app/docker-entrypoint.sh ./docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["sh", "/app/docker-entrypoint.sh"]
