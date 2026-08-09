-- L'affectation d'un professeur à une classe, PAR UNITÉ.
--
-- Elle pointait vers une MATIÈRE — une erreur faite avant que l'unité ne
-- devienne l'échelle de tout le reste : la maquette compte des heures d'unité,
-- un poste de professeur porte une unité, et l'emploi du temps posera des
-- blocs d'unité. Rattachée à la matière, l'affectation ne savait pas répondre
-- à « qui enseigne l'arabe au CE1 RED ? » — elle ne connaissait que القراءة.
--
-- Trois simplifications viennent avec :
--
-- 1. Le titulaire qui « enseigne tout » était un `subjectId` NULL, protégé par
--    un index partiel écrit à la main parce que Postgres traite les NULL comme
--    distincts. Il reçoit désormais une affectation par unité : le cas
--    particulier disparaît, et la rustine avec.
--
-- 2. `isTitulaire` monte sur la CLASSE. Il y en a exactement un, et une colonne
--    le garantit à elle seule.
--
-- 3. `weeklyHours` disparaît : le volume vient de la maquette
--    (niveau × unité → heures). Le stocker en double, c'était accepter qu'un
--    jour l'affectation dise 8 h quand la maquette en dit 6.
--
-- La table est VIDE — aucune école n'a eu le temps de l'utiliser.

DROP INDEX IF EXISTS "teaching_assignments_titulaire_unique";
DROP INDEX IF EXISTS "teaching_assignments_classId_employeeId_subjectId_key";

ALTER TABLE "teaching_assignments" DROP CONSTRAINT IF EXISTS "teaching_assignments_subjectId_fkey";
ALTER TABLE "teaching_assignments" DROP COLUMN IF EXISTS "subjectId";
ALTER TABLE "teaching_assignments" DROP COLUMN IF EXISTS "isTitulaire";
ALTER TABLE "teaching_assignments" DROP COLUMN IF EXISTS "weeklyHours";

ALTER TABLE "teaching_assignments" ADD COLUMN "uniteId" TEXT NOT NULL;
ALTER TABLE "teaching_assignments" ADD CONSTRAINT "teaching_assignments_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- UN professeur par (classe, unité). Deux professeurs d'arabe sur le même
-- CE1 RED, c'est un dédoublement — un vrai besoin, mais qui demande de dire qui
-- prend quel demi-groupe. Tant que cette question n'est pas posée, l'accepter
-- produirait des services faux des deux côtés.
CREATE UNIQUE INDEX "teaching_assignments_classId_uniteId_key"
  ON "teaching_assignments"("classId", "uniteId");

-- Le professeur principal, sur la classe.
ALTER TABLE "classes" ADD COLUMN "titulaireId" TEXT;
ALTER TABLE "classes" ADD CONSTRAINT "classes_titulaireId_fkey"
  FOREIGN KEY ("titulaireId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
