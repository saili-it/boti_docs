-- Grille tarifaire = frais mensuel d'étude per niveau (Level.monthlyTuition).
-- Services gain a billing frequency (unique | mensuel | annuel).
ALTER TABLE "levels" ADD COLUMN     "monthlyTuition" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "services" ADD COLUMN     "frequency" TEXT NOT NULL DEFAULT 'mensuel';
