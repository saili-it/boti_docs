# Boti backend — Fastify API + Prisma. Built from the monorepo root context
# (see docker-compose `build.context: .`) so workspaces resolve.
FROM node:20-alpine

# Prisma needs openssl on alpine; postgresql-client gives us pg_isready/psql.
RUN apk add --no-cache openssl postgresql-client bash

WORKDIR /app

# Install deps using the workspace manifests first (better layer caching).
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY packages/core/package*.json ./packages/core/
COPY packages/auth/package*.json ./packages/auth/
COPY packages/structure/package*.json ./packages/structure/
COPY packages/schooling/package*.json ./packages/schooling/
COPY packages/hr/package*.json ./packages/hr/

# Full source (node_modules excluded via .dockerignore).
COPY . .

# Install all workspaces. core's postinstall runs `prisma generate`.
RUN npm install

EXPOSE 3003

# Entrypoint waits for Postgres, applies migrations + seed + bootstrap, then starts.
ENTRYPOINT ["bash", "/app/backend/docker-entrypoint.sh"]
