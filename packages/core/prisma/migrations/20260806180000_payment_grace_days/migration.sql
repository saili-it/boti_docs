-- Tolérance de paiement, en jours, propre à l'école.
--
-- Une échéance ne porte pas de date d'exigibilité : elle porte `period`, le 1er
-- du mois couvert. Ce délai dit jusqu'à quel jour de ce mois le parent peut
-- régler sans apparaître dans le recouvrement. 0 conserve le comportement
-- actuel (exigible dès le 1er), ce qui rend la migration sans effet de bord.
ALTER TABLE "schools" ADD COLUMN "paymentGraceDays" INTEGER NOT NULL DEFAULT 0;

-- Les relances programmées et les promesses de paiement se consultent par date
-- (« qui dois-je rappeler aujourd'hui ? »), pas par dossier.
CREATE INDEX "recouvrement_actions_schoolId_nextActionAt_idx"
  ON "recouvrement_actions"("schoolId", "nextActionAt");
CREATE INDEX "recouvrement_actions_schoolId_promisedAt_idx"
  ON "recouvrement_actions"("schoolId", "promisedAt");
