-- Valider une évaluation : « evaluation:planValidate ».
--
-- SÉPARÉE DE « evaluation:write », et c est tout le sens du module. Le
-- professeur pose la date de SON contrôle ; il ne voit que sa matière, et ne
-- peut donc pas savoir que deux collègues ont posé la leur le même mardi. Seul
-- quelqu un qui regarde la semaine de la CLASSE le voit — c est lui qui valide.
--
-- Les fondre donnerait à chaque enseignant le pouvoir d annoncer ses épreuves
-- sans que personne ne regarde la charge de la classe, et le circuit que
-- l école a demandé n existerait plus que sur le papier.
--
-- La direction reçoit AUSSI la lecture : elle ne détenait aucun droit sur les
-- évaluations. Pas « write » : elle ne fait pas passer les contrôles.
--
-- Liste ÉNUMÉRÉE, à l inverse de celle du périmètre : ici la restriction est le
-- but. Quatre rôles détiennent « evaluation:write » ; les dériver tous rendrait
-- le valideur juge de sa propre proposition.
--
-- Rejouable : NOT EXISTS sur le triplet, identifiant non dérivé du contenu.

INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT gen_random_uuid()::text, r."id", s."id", v.permission
FROM (VALUES
  ('responsable_pedagogique', 'evaluation:planValidate'),
  ('censeur',                 'evaluation:planValidate'),
  ('direction',               'evaluation:planValidate'),
  ('direction',               'evaluation:read')
) AS v(role_name, permission)
JOIN "roles" r ON r."name" = v.role_name
CROSS JOIN "schools" s
WHERE NOT EXISTS (
  SELECT 1 FROM "role_permissions" x
  WHERE x."roleId" = r."id" AND x."schoolId" = s."id" AND x."permission" = v.permission
);
