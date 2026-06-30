#!/usr/bin/env bash
# Boti backend container startup:
#   1. wait for Postgres to accept connections
#   2. apply migrations (deploy = no shadow DB, safe for a prebuilt history)
#   3. seed RBAC roles + bootstrap a group/school/admin/levels/year (idempotent)
#   4. start the API
set -e

echo "⏳ Waiting for Postgres at ${PGHOST:-postgres}:${PGPORT:-5432}…"
until pg_isready -h "${PGHOST:-postgres}" -p "${PGPORT:-5432}" -U "${PGUSER:-boti_user}" >/dev/null 2>&1; do
  sleep 1
done
echo "✅ Postgres is ready."

echo "📦 Applying database migrations…"
# Run prisma from the core package dir, where package.json's `prisma.schema`
# already points at prisma/schema (multi-file).
( cd packages/core && npx prisma migrate deploy )

echo "🌱 Seeding roles…"
npm run seed --workspace=@boti/core

echo "🚀 Bootstrapping admin + starter data…"
npm run bootstrap --workspace=@boti/core

echo "🟢 Starting API on :${PORT:-3003}…"
exec npm start --workspace=backend
