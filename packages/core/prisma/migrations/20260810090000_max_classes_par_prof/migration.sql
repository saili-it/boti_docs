-- Combien de classes au plus un professeur peut prendre.
--
-- « Chez nous, un professeur ne dépasse pas trois classes » est une politique
-- d'école. Elle vivait dans la tête du responsable pédagogique, qui comptait
-- de mémoire au moment d'affecter ; elle vit désormais à côté de la tolérance
-- de paiement, l'autre politique de cette table.
--
-- NULL = pas de règle. SIGNALÉE, jamais bloquante : le jour où un professeur
-- part en cours d'année, il faut pouvoir confier sa classe à quelqu'un qui a
-- déjà son compte, et un refus laisserait une classe sans personne.

ALTER TABLE "schools" ADD COLUMN "maxClassesPerTeacher" INTEGER;
