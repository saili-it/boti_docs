-- Drop the placeholder `evaluationTypes` array: configured in the Niveaux page
-- but never read by any code. The future pedagogic module (notes & bulletins)
-- will own how each niveau is graded, with the design it actually needs.
ALTER TABLE "levels" DROP COLUMN "evaluationTypes";
