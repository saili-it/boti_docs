-- Les matières qu'un employé enseigne.
--
-- La spécialité vivait sur le POSTE — « Professeur d'arabe » portait l'unité
-- Arabe. Ça ne tient pas : un titulaire de primaire enseigne l'arabe, les
-- mathématiques et l'activité scientifique, et un poste n'en porte qu'une. Il
-- fallait le déclarer « polyvalent », c'est-à-dire sans spécialité du tout,
-- donc proposé pour tout — l'inverse de ce qu'on voulait.
--
-- AUCUNE LIGNE = SPÉCIALITÉ INCONNUE, et l'employé reste proposé partout. Ne
-- rien savoir des matières de quelqu'un ne doit pas le rendre inaffectable :
-- une école remplit ses classes avant de remplir ses fiches.

CREATE TABLE "employee_unites" (
  "id"         TEXT NOT NULL,
  "schoolId"   TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "uniteId"    TEXT NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "employee_unites_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "employee_unites_employeeId_uniteId_key"
  ON "employee_unites"("employeeId", "uniteId");
CREATE INDEX "employee_unites_schoolId_uniteId_idx" ON "employee_unites"("schoolId", "uniteId");

ALTER TABLE "employee_unites" ADD CONSTRAINT "employee_unites_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_unites" ADD CONSTRAINT "employee_unites_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_unites" ADD CONSTRAINT "employee_unites_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reprise : la spécialité déjà exprimée par le poste devient la première
-- matière de l'employé. Ne pas la reprendre ferait disparaître une information
-- que l'école avait saisie, et rendrait tout le monde « polyvalent » du jour au
-- lendemain.
INSERT INTO "employee_unites" ("id", "schoolId", "employeeId", "uniteId", "createdAt")
SELECT gen_random_uuid()::text, e."schoolId", e."id", p."uniteId", now()
FROM "employees" e
JOIN "postes" p ON p."id" = e."posteId"
WHERE p."uniteId" IS NOT NULL
  AND e."type" = 'teacher'
ON CONFLICT ("employeeId", "uniteId") DO NOTHING;

-- Et ce que les AFFECTATIONS révèlent déjà : un professeur qui enseigne l'arabe
-- au CP RED enseigne l'arabe, quoi qu'en dise son poste. C'est la source la
-- plus fiable dont on dispose, et la seule qui connaisse les polyvalents.
INSERT INTO "employee_unites" ("id", "schoolId", "employeeId", "uniteId", "createdAt")
SELECT DISTINCT gen_random_uuid()::text, t."schoolId", t."employeeId", t."uniteId", now()
FROM "teaching_assignments" t
ON CONFLICT ("employeeId", "uniteId") DO NOTHING;
