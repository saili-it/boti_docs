-- Le découpage des heures de la maquette en SÉANCES placeables.
--
-- « Arabe : 8 h par semaine » ne suffit pas à un générateur d'emploi du temps :
-- il ne sait pas s'il doit poser huit blocs d'une heure ou quatre blocs de deux
-- heures. Ces lignes le lui disent.
--
-- DES DURÉES LIBRES, une ligne par séance : l'école veut pouvoir dire
-- « Arabe = 2 séances de 2 h + 4 séances de 1 h ».
--
-- EN MINUTES, alors que `heures` est un flottant, et c'est délibéré : le quota
-- s'écrit comme le ministère l'écrit (« 8 h »), un bloc à poser doit être
-- EXACT, et une séance d'1 h 20 vaut 80 minutes là où 1,3333 heure n'existe
-- pas.

CREATE TABLE "maquette_seances" (
  "id"                TEXT NOT NULL,
  "maquetteHoraireId" TEXT NOT NULL,
  "order"             INTEGER NOT NULL,
  "minutes"           INTEGER NOT NULL,
  "label"             TEXT,
  CONSTRAINT "maquette_seances_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "maquette_seances_maquetteHoraireId_order_key"
  ON "maquette_seances"("maquetteHoraireId", "order");
CREATE INDEX "maquette_seances_maquetteHoraireId_idx"
  ON "maquette_seances"("maquetteHoraireId");
ALTER TABLE "maquette_seances" ADD CONSTRAINT "maquette_seances_maquetteHoraireId_fkey"
  FOREIGN KEY ("maquetteHoraireId") REFERENCES "maquette_horaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;
