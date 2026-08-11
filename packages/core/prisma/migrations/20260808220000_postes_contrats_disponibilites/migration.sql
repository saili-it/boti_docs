-- Le dossier d'un employé : son poste, son contrat, ses disponibilités.
--
-- L'emploi du temps ne peut pas se construire sans ces trois réponses, et
-- aucune n'existait : `Employee` portait un `jobTitle` en texte libre et rien
-- d'autre.
--
-- Ce qui n'est PAS ici : la paie, le CNSS, le RIB, les congés. Autre module.

CREATE TABLE "postes" (
  "id"        TEXT NOT NULL,
  "schoolId"  TEXT NOT NULL,
  "label"     TEXT NOT NULL,
  "family"    TEXT NOT NULL DEFAULT 'staff',
  "order"     INTEGER NOT NULL DEFAULT 0,
  "isActive"  BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "postes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "postes_schoolId_label_key" ON "postes"("schoolId", "label");
CREATE INDEX "postes_schoolId_order_idx" ON "postes"("schoolId", "order");
ALTER TABLE "postes" ADD CONSTRAINT "postes_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "employee_contracts" (
  "id"             TEXT NOT NULL,
  "schoolId"       TEXT NOT NULL,
  "employeeId"     TEXT NOT NULL,
  "kind"           TEXT NOT NULL DEFAULT 'cdi',
  "startDate"      TIMESTAMP(3) NOT NULL,
  "endDate"        TIMESTAMP(3),
  "weeklyHours"    DOUBLE PRECISION,
  "maxHoursPerDay" DOUBLE PRECISION,
  "note"           TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "employee_contracts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "employee_contracts_schoolId_employeeId_startDate_idx"
  ON "employee_contracts"("schoolId", "employeeId", "startDate");
ALTER TABLE "employee_contracts" ADD CONSTRAINT "employee_contracts_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_contracts" ADD CONSTRAINT "employee_contracts_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "employee_availability" (
  "id"             TEXT NOT NULL,
  "schoolId"       TEXT NOT NULL,
  "employeeId"     TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "weekday"        INTEGER NOT NULL,
  "startTime"      TEXT NOT NULL,
  "endTime"        TEXT NOT NULL,
  "note"           TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "employee_availability_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "employee_availability_schoolId_employeeId_academicYearId_weekday_idx"
  ON "employee_availability"("schoolId", "employeeId", "academicYearId", "weekday");
ALTER TABLE "employee_availability" ADD CONSTRAINT "employee_availability_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_availability" ADD CONSTRAINT "employee_availability_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_availability" ADD CONSTRAINT "employee_availability_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Le poste sur la fiche, avec son libellé recopié : retirer un poste du
-- référentiel ne doit pas effacer le métier de l'employé.
ALTER TABLE "employees" ADD COLUMN "posteId"    TEXT;
ALTER TABLE "employees" ADD COLUMN "posteLabel" TEXT;
ALTER TABLE "employees" ADD CONSTRAINT "employees_posteId_fkey"
  FOREIGN KEY ("posteId") REFERENCES "postes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Reprise de l'existant.
--
-- Les `jobTitle` déjà saisis DEVIENNENT le référentiel, plutôt que de laisser
-- l'école le ressaisir en regardant ses propres fiches. La famille se déduit du
-- `type` de l'employé qui portait le titre — c'est la seule information dont on
-- dispose, et elle est juste dans le cas qui compte : les professeurs.
--
-- Un même titre porté par un professeur et par un agent prendrait la famille du
-- premier arrivé ; `MIN` rend au moins le résultat déterministe plutôt que
-- dépendant de l'ordre de lecture.
INSERT INTO "postes" ("id", "schoolId", "label", "family", "order", "isActive", "createdAt", "updatedAt")
SELECT
  gen_random_uuid()::text,
  e."schoolId",
  trim(e."jobTitle"),
  MIN(e."type"),
  0,
  true,
  now(),
  now()
FROM "employees" e
WHERE e."jobTitle" IS NOT NULL AND trim(e."jobTitle") <> ''
GROUP BY e."schoolId", trim(e."jobTitle")
ON CONFLICT ("schoolId", "label") DO NOTHING;

UPDATE "employees" e
SET "posteId" = p."id", "posteLabel" = p."label"
FROM "postes" p
WHERE p."schoolId" = e."schoolId"
  AND p."label" = trim(e."jobTitle")
  AND e."jobTitle" IS NOT NULL
  AND trim(e."jobTitle") <> '';

-- Les postes courants d'une école marocaine, pour que le référentiel ne
-- s'ouvre pas vide. `ON CONFLICT DO NOTHING` : si l'école avait déjà saisi
-- « Professeur », on garde le sien et sa famille.
INSERT INTO "postes" ("id", "schoolId", "label", "family", "order", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, s."id", v."label", v."family", v."order", true, now(), now()
FROM "schools" s
CROSS JOIN (VALUES
  ('Professeur',                   'teacher', 10),
  ('Professeur principal',         'teacher', 20),
  ('Éducatrice',                   'teacher', 30),
  ('Directeur / Directrice',       'admin',   40),
  ('Responsable pédagogique',      'admin',   50),
  ('Surveillant général',          'admin',   60),
  ('Censeur',                      'admin',   70),
  ('Secrétaire',                   'admin',   80),
  ('Agent financier (caissier)',   'admin',   90),
  ('Assistant(e) RH',              'admin',  100),
  ('Agent de transport',           'support',110),
  ('Agent de sortie',              'support',120),
  ('Agent d''entretien',           'support',130),
  ('Infirmier / Infirmière',       'support',140),
  ('Responsable IT',               'support',150)
) AS v("label", "family", "order")
ON CONFLICT ("schoolId", "label") DO NOTHING;
