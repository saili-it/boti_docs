#!/usr/bin/env bash
# Boti backend container startup:
#   1. wait for Postgres to accept connections
#   2. apply migrations (deploy = no shadow DB, safe for a prebuilt history)
#   3. charger le jeu de test (sur demande, base vide seulement)
#   4. seed RBAC roles + bootstrap a group/school/admin/levels/year (idempotent)
#   5. start the API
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

# LE JEU DE TEST, avant les rôles et l amorçage.
#
# Il apporte son propre établissement, ses années et ses comptes ; les deux
# étapes suivantes sont idempotentes et retrouveront cet existant au lieu d en
# créer un second. Le semis des rôles accordera ensuite les permissions par
# défaut à l école chargée — le jeu ne les transporte PAS, car les rôles ont
# des identifiants différents sur une base fraîche et les permissions
# pointeraient dans le vide.
#
# Sans CHARGER_JEU_DE_TEST=1, cette ligne ne fait rien du tout.
bash backend/charger-jeu-de-test.sh

echo "🌱 Seeding roles…"
npm run seed --workspace=@boti/core

echo "🚀 Bootstrapping admin + starter data…"
npm run bootstrap --workspace=@boti/core

echo "🟢 Starting API on :${PORT:-3003}…"
exec npm start --workspace=backend
