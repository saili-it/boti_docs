-- Accorder les droits du référentiel pédagogique sur chaque établissement.
--
-- Rappel du piège, déjà rencontré : DEFAULT_ROLE_PERMISSIONS ne sert QU AU SEED
-- d une école neuve. À l exécution, la base fait foi. Ajouter une permission au
-- catalogue ne la donne donc à personne sur les écoles existantes — c est ce qui
-- avait laissé finance:validate sans titulaire, et l onglet « À valider »
-- réservé au seul admin.
--
-- Écrite pour se réparer elle-même : pas d identifiant dérivé du contenu (une
-- collision suffirait à sauter une ligne en silence), et un NOT EXISTS sur le
-- seul triplet qui compte. La rejouer comble ce qui manque sans rien dupliquer.

INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT gen_random_uuid()::text, r."id", s."id", v.permission
FROM (VALUES
  ('direction', 'teaching:read'),
  ('direction', 'teaching:write'),
  ('teacher', 'teaching:read'),
  ('responsable_pedagogique', 'teaching:read'),
  ('responsable_pedagogique', 'teaching:write'),
  ('surveillant_general', 'teaching:read'),
  ('censeur', 'teaching:read'),
  ('censeur', 'teaching:write')
) AS v(role_name, permission)
JOIN "roles" r ON r."name" = v.role_name
CROSS JOIN "schools" s
WHERE NOT EXISTS (
  SELECT 1 FROM "role_permissions" x
  WHERE x."roleId" = r."id" AND x."schoolId" = s."id" AND x."permission" = v.permission
);
