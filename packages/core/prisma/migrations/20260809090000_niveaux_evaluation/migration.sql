-- Comment un niveau est évalué, et s'il exige un test d'admission.
--
-- Le schéma disait explicitement que ni l'un ni l'autre ne vivrait ici : les
-- types d'évaluation devaient attendre le module pédagogique, et « test
-- obligatoire » se déduisait de l'existence d'un TestTemplate. Les deux
-- décisions sont revues.
--
-- Les types d'évaluation sont une propriété du NIVEAU, pas de la note : un CE1
-- fait du contrôle continu qu'il y ait des notes saisies ou non.
--
-- « Faut-il un test ? » est une politique du niveau ; « lequel ? » est un
-- modèle de test. Les deux ne s'allument pas au même moment — une école décide
-- en juin que le CP passera un test et n'écrit les questions qu'en juillet.
-- Déduire la première de la seconde la rendait insaisissable.

ALTER TABLE "levels" ADD COLUMN "evaluationKinds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "levels" ADD COLUMN "admissionTestRequired" BOOLEAN NOT NULL DEFAULT false;

-- Reprise : là où un modèle de test EXISTE déjà, le niveau l'exigeait bel et
-- bien. Ne pas reprendre ferait disparaître une exigence que l'école avait
-- exprimée, sans que personne ne le remarque avant les admissions.
UPDATE "levels" l
SET "admissionTestRequired" = true
WHERE EXISTS (SELECT 1 FROM "test_templates" t WHERE t."levelId" = l."id");
