-- Décider d un justificatif : « attendance:justify ».
--
-- DÉLIBÉRÉMENT SÉPARÉE DE « attendance:write », et c est le seul choix de droits
-- qu il fallait faire pour ce module. Le professeur SAISIT l appel ; le
-- responsable pédagogique DÉCIDE si l absence est excusée. Fondre les deux
-- donnerait à chaque enseignant le pouvoir d effacer les absences de ses propres
-- élèves — et le compteur du bulletin ne voudrait plus rien dire.
--
-- La liste est ÉNUMÉRÉE et non dérivée, contrairement à celle du périmètre.
-- Huit rôles détiennent « attendance:write » aujourd hui : les dériver tous
-- donnerait le pouvoir de décision à l éducatrice, au responsable d étage et à
-- l encadrant, qui surveillent mais n arbitrent pas. Ici la restriction est le
-- but, pas un effet de bord.
--
-- La direction reçoit AUSSI la lecture : elle ne détenait aucun droit sur les
-- absences, ce qui laissait le chef d établissement incapable d ouvrir l écran
-- qu il finance. Pas « write » en revanche : la direction ne fait pas l appel.
--
-- Rejouable : NOT EXISTS sur le triplet, identifiant non dérivé du contenu.

INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT gen_random_uuid()::text, r."id", s."id", v.permission
FROM (VALUES
  ('responsable_pedagogique', 'attendance:justify'),
  ('censeur',                 'attendance:justify'),
  ('surveillant_general',     'attendance:justify'),
  ('direction',               'attendance:justify'),
  ('direction',               'attendance:read')
) AS v(role_name, permission)
JOIN "roles" r ON r."name" = v.role_name
CROSS JOIN "schools" s
WHERE NOT EXISTS (
  SELECT 1 FROM "role_permissions" x
  WHERE x."roleId" = r."id" AND x."schoolId" = s."id" AND x."permission" = v.permission
);
