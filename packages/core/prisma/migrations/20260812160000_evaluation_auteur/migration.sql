-- QUI a déclaré l évaluation, distinct de QUI la fait passer.
--
-- Les deux étaient confondus dans « teacherLabel » : il portait l enseignant
-- quand le compte en avait un, et le nom de la personne devant l écran sinon.
-- Deux sens dans un champ, donc aucun des deux fiable — et la question « qui a
-- posé ce contrôle ? » ne pouvait pas se répondre pour une épreuve saisie par
-- l administration.
--
-- Ils coïncident presque toujours, et c est justement quand ils diffèrent qu il
-- faut pouvoir les distinguer : un responsable qui saisit pour un collègue
-- absent, une secrétaire qui reporte un examen officiel.
--
-- « createdById » existait déjà mais SANS libellé — un identifiant qui pointe
-- vers un compte supprimé ne dit plus rien. Le libellé est donc recopié, comme
-- pour la classe, l unité et la décision.
--
-- Les lignes existantes gardent NULL : on ne fabrique pas un auteur qu on n a
-- jamais enregistré, et l écran écrit « non précisé » plutôt que d inventer.

ALTER TABLE "evaluations" ADD COLUMN "createdByLabel" TEXT;
