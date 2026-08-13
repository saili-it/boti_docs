#!/usr/bin/env bash
# Charger le JEU DE TEST dans une base fraîche.
#
# Ce que c'est : un instantané complet de l'environnement de développement —
# paramétrage pédagogique, personnel, élèves, dossiers, factures, emploi du
# temps. Il sert à ÉPROUVER le produit sur un serveur, pas à faire tourner une
# vraie école : les élèves y sont inventés, les dettes aussi.
#
# TROIS GARDE-FOUS, parce qu'un chargement de données au démarrage est
# exactement le genre de chose qui écrase le travail de quelqu'un :
#
#   1. IL FAUT LE DEMANDER — sans CHARGER_JEU_DE_TEST=1, il ne fait rien. Un
#      déploiement de production ne se retrouve pas peuplé d'élèves fictifs
#      parce qu'une variable a été oubliée.
#   2. IL NE CHARGE QUE DANS LE VIDE — s'il existe déjà un établissement, on ne
#      touche à rien. Redémarrer ou mettre à jour ne peut donc pas remplacer ce
#      que l'école a saisi depuis.
#   3. TOUT OU RIEN — une seule transaction. Une erreur au milieu laisse la base
#      exactement comme avant, jamais à moitié peuplée.
#
# `CHARGER_JEU_DE_TEST=force` passe outre le garde-fou n° 2 : à n'utiliser que
# sur une base qu'on accepte de voir doublonner.
#
# psql plutôt que Prisma : le fichier est un dump `COPY … FROM stdin`, que psql
# lit nativement. Le pilote, lui, passe toutes les valeurs en texte et Postgres
# refuse alors d'y voir des dates — on se battrait contre l'outil pour rien.
set -e

FICHIER="${1:-packages/core/prisma/seed-data/jeu-de-test.sql}"

if [ "${CHARGER_JEU_DE_TEST}" != "1" ] && [ "${CHARGER_JEU_DE_TEST}" != "force" ]; then
  echo "📚 Jeu de test : non demandé (CHARGER_JEU_DE_TEST absent) — ignoré."
  exit 0
fi

if [ ! -f "${FICHIER}" ]; then
  echo "📚 Jeu de test : fichier introuvable (${FICHIER}) — ignoré."
  exit 0
fi

# Le mot de passe : psql ne lit pas DATABASE_URL, il veut PGPASSWORD. On le
# dérive plutôt que de le redemander en variable — une seconde source de vérité
# pour un mot de passe finit toujours par diverger de la première.
if [ -z "${PGPASSWORD}" ] && [ -n "${DATABASE_URL}" ]; then
  PGPASSWORD=$(printf '%s' "${DATABASE_URL}" | sed -E 's#^[a-z]+://[^:]+:([^@]+)@.*#\1#')
  export PGPASSWORD
fi

PSQL="psql -h ${PGHOST:-postgres} -p ${PGPORT:-5432} -U ${PGUSER:-boti_user} -d ${PGDATABASE:-boti_dev} -qtA"

# ON NE DEVINE PAS. Si le compte n'est pas lu, on s'arrête : la version
# précédente retombait sur « 0 » en cas d'échec de connexion, donc une base
# inaccessible passait pour une base VIDE — et le chargement partait par-dessus
# des données existantes. Un garde-fou qui échoue ouvert n'en est pas un.
if ! ECOLES=$(${PSQL} -c 'SELECT count(*) FROM schools;' 2>&1); then
  echo "📚 Jeu de test : impossible de lire la base — ARRÊT, rien touché."
  echo "   ${ECOLES}"
  exit 1
fi
ECOLES=$(printf '%s' "${ECOLES}" | tr -d '[:space:]')

if [ "${ECOLES}" != "0" ] && [ "${CHARGER_JEU_DE_TEST}" != "force" ]; then
  echo "📚 Jeu de test : ${ECOLES} établissement(s) déjà en base — rien touché."
  exit 0
fi

echo "📚 Chargement du jeu de test…"
# Les contrôles de clés sont suspendus LE TEMPS de la transaction : pg_dump
# écrit les tables par ordre ALPHABÉTIQUE, pas par ordre de dépendance, et les
# `matieres` y précèdent les `unites` qu'elles référencent. `SET LOCAL` les
# rétablit au COMMIT, quoi qu'il arrive.
{
  echo "BEGIN;"
  echo "SET LOCAL session_replication_role = 'replica';"
  cat "${FICHIER}"
  echo "COMMIT;"
} | psql -h "${PGHOST:-postgres}" -p "${PGPORT:-5432}" -U "${PGUSER:-boti_user}" \
        -d "${PGDATABASE:-boti_dev}" -v ON_ERROR_STOP=1 -q

echo "📚 Jeu de test chargé :"
${PSQL} -c "SELECT '  ' || count(*) || ' établissement(s)' FROM schools;"
${PSQL} -c "SELECT '  ' || count(*) || ' niveaux, ' || (SELECT count(*) FROM students) || ' élèves, ' || (SELECT count(*) FROM employees) || ' employés' FROM levels;"
echo "⚠  Données FICTIVES — élèves, factures et dettes inventés."
