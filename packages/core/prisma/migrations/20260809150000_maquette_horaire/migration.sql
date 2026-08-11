-- La maquette horaire : combien d'heures chaque niveau doit à chaque unité,
-- par semaine.
--
-- La grille officielle de l'école, réglée UNE FOIS par le responsable
-- pédagogique. L'emploi du temps y lira ce qu'il doit placer et pourra dire
-- « CE1 doit 24 h, 19 h sont posées ». Sans elle, un emploi du temps ne sait
-- pas quand il est complet.
--
-- PAR UNITÉ, pas par matière : c'est « Arabe » qu'un créneau affiche et qu'un
-- professeur enseigne. Les matières en dessous servent à la NOTE.
--
-- PAR ANNÉE, pas par période : un volume hebdomadaire ne change pas entre le
-- premier et le deuxième semestre, et le découper aurait doublé la saisie
-- pour rien.

CREATE TABLE "maquette_horaire" (
  "id"             TEXT NOT NULL,
  "schoolId"       TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "levelId"        TEXT NOT NULL,
  "uniteId"        TEXT NOT NULL,
  -- Un flottant : une heure et demie de sport est banale, et forcer un entier
  -- obligerait à mentir ou à saisir des minutes.
  "heures"         DOUBLE PRECISION NOT NULL DEFAULT 0,
  "order"          INTEGER NOT NULL DEFAULT 0,
  "note"           TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "maquette_horaire_pkey" PRIMARY KEY ("id")
);

-- Une seule ligne par (année, niveau, unité) : deux lignes « Arabe »
-- donneraient deux volumes au même niveau, et l'emploi du temps ne saurait pas
-- lequel remplir.
CREATE UNIQUE INDEX "maquette_horaire_academicYearId_levelId_uniteId_key"
  ON "maquette_horaire"("academicYearId", "levelId", "uniteId");
CREATE INDEX "maquette_horaire_scope_idx"
  ON "maquette_horaire"("schoolId", "academicYearId", "levelId");

ALTER TABLE "maquette_horaire" ADD CONSTRAINT "maquette_horaire_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maquette_horaire" ADD CONSTRAINT "maquette_horaire_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maquette_horaire" ADD CONSTRAINT "maquette_horaire_levelId_fkey"
  FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maquette_horaire" ADD CONSTRAINT "maquette_horaire_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;
