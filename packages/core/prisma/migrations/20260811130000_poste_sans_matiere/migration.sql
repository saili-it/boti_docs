-- Le poste ne porte plus de matière.
--
-- Il en a porté une le temps d'une journée, et ça ne tenait pas : le poste dit
-- la FONCTION — professeur, responsable pédagogique, agent de sortie — quand la
-- matière dit ce qu'on enseigne. Les deux ne se recouvrent pas, et un poste par
-- matière aurait multiplié le référentiel des fonctions par celui des unités :
-- « Professeur d'arabe », « Professeur de français », « Professeur de
-- mathématiques »… au lieu d'un seul « Professeur ».
--
-- Les matières vivent sur la PERSONNE (`employee_unites`), où elles peuvent
-- être plusieurs — un titulaire de primaire en enseigne trois.
--
-- Rien à reprendre : la migration précédente a déjà recopié la matière du poste
-- sur chaque employé qui la portait, et les affectations existantes ont
-- complété le reste.

ALTER TABLE "postes" DROP CONSTRAINT IF EXISTS "postes_uniteId_fkey";
DROP INDEX IF EXISTS "postes_schoolId_uniteId_idx";
ALTER TABLE "postes" DROP COLUMN IF EXISTS "uniteId";
