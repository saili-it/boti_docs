-- Le périmètre des classes : accorder « class:allClasses » aux rôles qui, jusqu à
-- présent, voyaient tout — c est à dire tous ceux qui détiennent class:read.
--
-- SAUF L ENSEIGNANT. C est le seul dont on change le comportement, et c est tout
-- l objet de la migration : lui seul a un périmètre déductible, celui de ses
-- affectations. Les autres — surveillant, agent de sortie, responsable d étage —
-- n ont aucune notion de « leurs » classes dans le modèle ; les restreindre ne
-- les limiterait pas, ça leur retirerait tout.
--
-- Dérivée de l existant plutôt qu énumérée : une liste écrite à la main aurait
-- oublié un rôle créé depuis, et ce rôle aurait perdu l accès aux classes sans
-- que rien ne le dise. Ici, quiconque voyait les classes hier les voit encore.
--
-- Rejouable : le NOT EXISTS porte sur le seul triplet qui compte, et l identifiant
-- n est pas dérivé du contenu.

INSERT INTO "role_permissions" ("id", "roleId", "schoolId", "permission")
SELECT gen_random_uuid()::text, rp."roleId", rp."schoolId", 'class:allClasses'
FROM "role_permissions" rp
JOIN "roles" r ON r."id" = rp."roleId"
WHERE rp."permission" = 'class:read'
  AND r."name" <> 'teacher'
  AND NOT EXISTS (
    SELECT 1 FROM "role_permissions" x
    WHERE x."roleId" = rp."roleId"
      AND x."schoolId" = rp."schoolId"
      AND x."permission" = 'class:allClasses'
  );
