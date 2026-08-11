-- Les cours posés sur la semaine.
--
-- Il n'y a PAS de table « emploi du temps » : un emploi du temps n'est rien
-- d'autre que l'ensemble des cours d'une classe. Un conteneur n'aurait porté
-- aucune donnée et aurait ajouté une ligne à créer avant de poser le premier
-- cours.
--
-- (JOUR, HEURE DE DÉBUT, DURÉE) et non un numéro de créneau : la grille est un
-- axe de temps, on dépose un bloc où l'on veut.
--
-- PAS DE DATE : un emploi du temps est une SEMAINE TYPE. Le jour réel se
-- calcule en croisant avec le calendrier, qui sait déjà quand l'école ouvre.
-- Une ligne par occurrence aurait produit 30 cours x 36 semaines par classe, à
-- regénérer à chaque vacance déplacée.

CREATE TABLE "cours" (
  "id"             TEXT NOT NULL,
  "schoolId"       TEXT NOT NULL,
  "academicYearId" TEXT NOT NULL,
  "classId"        TEXT NOT NULL,
  "uniteId"        TEXT NOT NULL,
  "employeeId"     TEXT,
  "roomId"         TEXT,
  "weekday"        INTEGER NOT NULL,
  "startTime"      TEXT NOT NULL,
  "endTime"        TEXT NOT NULL,
  "note"           TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "cours_pkey" PRIMARY KEY ("id")
);

-- Les trois questions que l'écran pose sans arrêt : la grille d'une classe,
-- celle d'un professeur, celle d'une salle.
CREATE INDEX "cours_classe_idx"  ON "cours"("schoolId", "academicYearId", "classId", "weekday");
CREATE INDEX "cours_prof_idx"    ON "cours"("schoolId", "academicYearId", "employeeId", "weekday");
CREATE INDEX "cours_salle_idx"   ON "cours"("schoolId", "academicYearId", "roomId", "weekday");

ALTER TABLE "cours" ADD CONSTRAINT "cours_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cours" ADD CONSTRAINT "cours_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cours" ADD CONSTRAINT "cours_classId_fkey"
  FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cours" ADD CONSTRAINT "cours_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- SetNull : le départ d'un professeur ou la fermeture d'une salle ne doit pas
-- effacer la grille de la classe.
ALTER TABLE "cours" ADD CONSTRAINT "cours_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cours" ADD CONSTRAINT "cours_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
