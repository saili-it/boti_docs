-- Réconcilier les droits d amorçage des fonctions ajoutées.
--
-- La migration precedente en avait semé 176 sur 178 : student:read et
-- student:write manquaient au rôle Admission, sur un établissement et pas sur
-- l autre. La cause n a pas pu être établie — les identifiants calculés étaient
-- libres et le triplet (rôle, école, permission) n existait pas — mais le
-- symptôme, lui, est net : une personne de l admission ne pouvait pas ouvrir la
-- fiche d un élève qu elle venait d inscrire.
--
-- Celle-ci est écrite pour se réparer elle-même. Elle ne calcule plus
-- d identifiant à partir du contenu (une collision suffirait à sauter une
-- ligne en silence) et s appuie sur la seule contrainte qui compte, l unicité
-- du triplet. La rejouer ne duplique rien et comble ce qui manque.

INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT gen_random_uuid()::text, r."id", s."id", v.permission
FROM (VALUES
  ('responsable_financier', 'student:read'),
  ('responsable_financier', 'level:read'),
  ('responsable_financier', 'academicYear:read'),
  ('responsable_financier', 'bankAccount:read'),
  ('responsable_financier', 'bankAccount:write'),
  ('responsable_financier', 'finance:read'),
  ('responsable_financier', 'finance:write'),
  ('responsable_financier', 'finance:discountAdmin'),
  ('responsable_financier', 'finance:avoir'),
  ('responsable_financier', 'finance:validate'),
  ('assistant_financier_pedago', 'student:read'),
  ('assistant_financier_pedago', 'class:read'),
  ('assistant_financier_pedago', 'preinscription:read'),
  ('assistant_financier_pedago', 'preinscription:write'),
  ('assistant_financier_pedago', 'enrollment:read'),
  ('assistant_financier_pedago', 'finance:read'),
  ('assistant_financier_pedago', 'finance:write'),
  ('responsable_pedagogique', 'employee:read'),
  ('responsable_pedagogique', 'level:read'),
  ('responsable_pedagogique', 'academicYear:read'),
  ('responsable_pedagogique', 'student:read'),
  ('responsable_pedagogique', 'student:write'),
  ('responsable_pedagogique', 'class:read'),
  ('responsable_pedagogique', 'class:write'),
  ('responsable_pedagogique', 'class:delete'),
  ('responsable_pedagogique', 'enrollment:read'),
  ('responsable_pedagogique', 'enrollment:write'),
  ('responsable_pedagogique', 'evaluation:read'),
  ('responsable_pedagogique', 'evaluation:write'),
  ('responsable_pedagogique', 'attendance:read'),
  ('responsable_pedagogique', 'attendance:write'),
  ('assistant', 'student:read'),
  ('assistant', 'class:read'),
  ('assistant', 'preinscription:read'),
  ('assistant', 'preinscription:write'),
  ('assistant', 'enrollment:read'),
  ('educatrice', 'student:read'),
  ('educatrice', 'class:read'),
  ('educatrice', 'attendance:read'),
  ('educatrice', 'attendance:write'),
  ('assistant_rh', 'employee:read'),
  ('assistant_rh', 'employee:write'),
  ('assistant_rh', 'user:read'),
  ('communication', 'student:read'),
  ('communication', 'class:read'),
  ('communication', 'preinscription:read'),
  ('surveillant_general', 'student:read'),
  ('surveillant_general', 'class:read'),
  ('surveillant_general', 'enrollment:read'),
  ('surveillant_general', 'attendance:read'),
  ('surveillant_general', 'attendance:write'),
  ('censeur', 'level:read'),
  ('censeur', 'academicYear:read'),
  ('censeur', 'student:read'),
  ('censeur', 'student:write'),
  ('censeur', 'class:read'),
  ('censeur', 'class:write'),
  ('censeur', 'evaluation:read'),
  ('censeur', 'evaluation:write'),
  ('censeur', 'attendance:read'),
  ('censeur', 'attendance:write'),
  ('agent_sortie', 'student:read'),
  ('agent_sortie', 'class:read'),
  ('agent_sortie', 'attendance:read'),
  ('responsable_it', 'role:read'),
  ('responsable_it', 'role:write'),
  ('responsable_it', 'user:read'),
  ('responsable_it', 'user:write'),
  ('responsable_it', 'school:read'),
  ('responsable_it', 'site:read'),
  ('responsable_it', 'site:write'),
  ('responsable_it', 'room:read'),
  ('responsable_it', 'room:write'),
  ('responsable_it', 'level:read'),
  ('responsable_it', 'academicYear:read'),
  ('responsable_etage', 'student:read'),
  ('responsable_etage', 'class:read'),
  ('responsable_etage', 'attendance:read'),
  ('responsable_etage', 'attendance:write'),
  ('admission', 'level:read'),
  ('admission', 'academicYear:read'),
  ('admission', 'preinscription:read'),
  ('admission', 'preinscription:write'),
  ('admission', 'student:read'),
  ('admission', 'student:write'),
  ('admission', 'enrollment:read'),
  ('admission', 'enrollment:write'),
  ('admission', 'class:read'),
  ('admission', 'finance:read')
) AS v(role_name, permission)
JOIN "roles" r ON r."name" = v.role_name
CROSS JOIN "schools" s
WHERE NOT EXISTS (
  SELECT 1 FROM "role_permissions" x
  WHERE x."roleId" = r."id" AND x."schoolId" = s."id" AND x."permission" = v.permission
);
