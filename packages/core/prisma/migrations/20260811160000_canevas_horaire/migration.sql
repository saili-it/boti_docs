-- Le canevas de l'emploi du temps : quels jours, de quand à quand, à quel pas.
--
-- UN AXE DE TEMPS, PAS UNE LISTE DE SÉANCES NUMÉROTÉES. Un cours est
-- (jour, heure de début, durée) et se pose où l'on veut. Une grille de créneaux
-- figés a existé ici et a été retirée : elle obligeait à déclarer d'avance
-- chaque durée possible, et rendait « ce professeur est-il pris à 9 h ? »
-- approximatif dès que deux classes ne sonnaient pas ensemble.
--
-- `teachingDays` rebouche au passage un trou ouvert en supprimant cette
-- grille : le calendrier scolaire retombait sur un lundi–samedi présumé faute
-- de savoir, et une école fermée le samedi voyait ses samedis comptés comme
-- jours d'école.

ALTER TABLE "schools" ADD COLUMN "teachingDays" INTEGER[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6];
ALTER TABLE "schools" ADD COLUMN "dayStartTime" TEXT NOT NULL DEFAULT '08:00';
ALTER TABLE "schools" ADD COLUMN "dayEndTime"   TEXT NOT NULL DEFAULT '18:00';
ALTER TABLE "schools" ADD COLUMN "slotMinutes"  INTEGER NOT NULL DEFAULT 30;
