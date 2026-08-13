-- Les demandes de dépense : proposer, puis autoriser.
--
-- Le comptable propose « Nettoyage des vitres, 800 DH » ; la direction
-- autorise ; la ligne devient une dépense. La séparation existait déjà dans les
-- droits, sans écran pour s'en servir :
--
--   finance:write     comptable, assistant financier, resp. financier → PROPOSE
--   finance:validate  direction, resp. financier                      → AUTORISE
--
-- UNE DEMANDE ET UNE DÉPENSE SONT LE MÊME ENREGISTREMENT. Deux tables auraient
-- dupliqué douze champs et obligé à les recopier à l'approbation — avec la
-- divergence qui vient toujours d'une recopie. C'est aussi ce que montre la
-- plateforme de référence : « Nettoyage vitres » y figure à la fois dans la
-- liste des dépenses et dans celle des demandes en attente.

ALTER TABLE "expenses"
  -- `approved` par défaut, et c'est le point important pour l'existant : la
  -- finance qui saisit une dépense déjà payée ne demande l'autorisation de
  -- personne. Toutes les dépenses enregistrées jusqu'ici le restent, et aucun
  -- total ne bouge.
  ADD COLUMN "state"          TEXT NOT NULL DEFAULT 'approved',
  ADD COLUMN "decidedById"    TEXT,
  ADD COLUMN "decidedByLabel" TEXT,
  ADD COLUMN "decidedAt"      TIMESTAMP(3),
  ADD COLUMN "decisionNote"   TEXT;

-- La file des demandes : les `pending` d'une école, les plus récentes en tête.
CREATE INDEX "expenses_schoolId_state_createdAt_idx"
  ON "expenses" ("schoolId", "state", "createdAt");
