-- Un départ autorisé MALGRÉ un impayé laisse une trace.
--
-- Jusqu'ici, confirmer un départ ne regardait que les documents de sortie :
-- un élève devant six mois pouvait être archivé, et la dette partait avec lui
-- sans que rien ne l'enregistre. Le blocage arrive avec cette migration ; ces
-- colonnes servent au SEUL cas où quelqu'un passe outre.
--
-- `derogationMontant` est figé volontairement. Recalculer ce solde plus tard le
-- trouverait à zéro — la facture aura été effacée par un avoir, ou
-- l'inscription supprimée — et la trace dirait « autorisé pour 0 DH »,
-- c'est-à-dire précisément l'inverse de ce qui s'est passé.

ALTER TABLE "end_of_year_decisions"
  ADD COLUMN "derogationMotif"   TEXT,
  ADD COLUMN "derogationMontant" DECIMAL(10,2),
  ADD COLUMN "derogationById"    TEXT,
  ADD COLUMN "derogationByLabel" TEXT,
  ADD COLUMN "derogationAt"      TIMESTAMP(3);

-- Retrouver les départs dérogés d'une école : la question d'un contrôle de
-- gestion (« qui a laissé partir des impayés cette année, et pour combien ? »).
-- Index PARTIEL : les dérogations sont l'exception, indexer les NULL avec
-- gonflerait l'index de toute la population scolaire pour rien.
CREATE INDEX "end_of_year_decisions_derogation_idx"
  ON "end_of_year_decisions" ("schoolId", "derogationAt")
  WHERE "derogationAt" IS NOT NULL;
