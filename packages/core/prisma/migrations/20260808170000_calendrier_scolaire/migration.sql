-- Le calendrier de l'école — quand elle a lieu, et sur quel rythme.
--
-- Purement additive : trois tables neuves, rien de touché ailleurs.
--
-- POURQUOI MAINTENANT. Le produit ne savait pas que le dimanche existe, ni
-- qu'une école ferme en février. Sans ce calendrier, la saisie d'absences
-- accepterait une absence un jour férié, et un taux d'absentéisme se
-- calculerait sur un dénominateur inventé.
--
-- LES BORNES D'UNE FERMETURE SONT INCLUSES DES DEUX CÔTÉS. Un férié d'un jour a
-- startDate = endDate, comme sur l'écran de référence (« Du 06/11/2025 Au
-- 06/11/2025 »). Un intervalle demi-ouvert fermerait l'école un jour de trop ou
-- un jour de moins, et personne ne s'en apercevrait avant le rapport de
-- trimestre. La règle est écrite une seule fois, dans
-- packages/core/src/seances/, et lue par le service comme par l'écran.

CREATE TABLE "school_holidays" (
    "id"             TEXT NOT NULL,
    "schoolId"       TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "title"          TEXT NOT NULL,
    -- vacances | ferie | fermeture
    "kind"           TEXT NOT NULL DEFAULT 'vacances',
    "startDate"      TIMESTAMP(3) NOT NULL,
    "endDate"        TIMESTAMP(3) NOT NULL,
    -- NULL = toute l'école. Une sortie du préscolaire ne ferme pas le collège.
    "cycle"          TEXT,
    "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"      TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_holidays_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "seance_grids" (
    "id"           TEXT NOT NULL,
    "schoolId"     TEXT NOT NULL,
    "cycle"        TEXT NOT NULL,
    -- Jours ISO travaillés : 1 = lundi … 7 = dimanche. Le défaut est
    -- lundi-samedi, le rythme marocain courant : une école qui ne travaille pas
    -- le samedi le déclare, tandis que supposer cinq jours fermerait un jour
    -- d'école que personne n'a demandé de fermer.
    "teachingDays" INTEGER[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6],
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "seance_grids_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "seance_slots" (
    "id"        TEXT NOT NULL,
    "gridId"    TEXT NOT NULL,
    -- `order` EST le numéro de séance, le seul repère que portera une feuille
    -- d'appel. Les horaires ne sont qu'un libellé, stockés en TEXTE « HH:MM » :
    -- ce sont des étiquettes, pas des instants, et un timestamp pour 08:30 est
    -- un piège de fuseau horaire.
    "order"     INTEGER NOT NULL,
    "label"     TEXT,
    "startTime" TEXT,
    "endTime"   TEXT,

    CONSTRAINT "seance_slots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "school_holidays_schoolId_academicYearId_startDate_idx"
  ON "school_holidays"("schoolId", "academicYearId", "startDate");

-- Une grille par (école, cycle) : c'est un réglage, pas une donnée à ressaisir.
CREATE UNIQUE INDEX "seance_grids_schoolId_cycle_key" ON "seance_grids"("schoolId", "cycle");
CREATE UNIQUE INDEX "seance_slots_gridId_order_key" ON "seance_slots"("gridId", "order");

ALTER TABLE "school_holidays" ADD CONSTRAINT "school_holidays_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "school_holidays" ADD CONSTRAINT "school_holidays_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "seance_grids" ADD CONSTRAINT "seance_grids_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "seance_slots" ADD CONSTRAINT "seance_slots_gridId_fkey"
  FOREIGN KEY ("gridId") REFERENCES "seance_grids"("id") ON DELETE CASCADE ON UPDATE CASCADE;
