-- Type d'évaluation per niveau (placeholder list; Scolarité module manages later).
ALTER TABLE "levels" ADD COLUMN     "evaluationTypes" TEXT[] DEFAULT ARRAY[]::TEXT[];
