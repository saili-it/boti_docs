-- Retirer la grille de séances : l'emploi du temps s'en chargera.
--
-- Elle avait été créée pour que la saisie d'absences dispose d'ordinaux de
-- séance sans attendre l'emploi du temps. L'école a tranché autrement : le
-- rythme d'une journée et ses séances viendront de l'emploi du temps, qui les
-- déduira des disponibilités des professeurs. Deux sources pour la même chose
-- auraient fini par se contredire, et c'est la saisie d'absences qui aurait
-- proposé des séances que l'emploi du temps ignore.
--
-- CONSÉQUENCE ASSUMÉE : plus rien ne dit combien de séances porte une journée.
-- La saisie d'absences PAR SÉANCE attend donc l'emploi du temps.
--
-- Les FERMETURES restent : un jour férié n'a rien à voir avec un emploi du
-- temps, et le calendrier s'en sert dès aujourd'hui.
--
-- Les deux tables sont VIDES — aucune école n'a eu le temps de les remplir.

DROP TABLE IF EXISTS "seance_slots";
DROP TABLE IF EXISTS "seance_grids";
