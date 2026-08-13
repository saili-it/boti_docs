-- La dépense retrouve ce qui lui manquait pour être lisible.
--
-- Le tableau des dépenses affichait la RUBRIQUE là où il fallait l'INTITULÉ :
-- trois lignes « Frais de fonctionnement » à 100, 800 et 1 500 DH ne se
-- distinguent pas, alors que « Nettoyage des vitres » se lit d'un coup. La
-- rubrique dit la famille, jamais la dépense elle-même.
--
-- S'y ajoutent ce qu'on cherche quand on cherche une dépense : à qui on a payé,
-- sur quelle facture, pour quelle année, et qui l'a saisie.

ALTER TABLE "expenses"
  ADD COLUMN "label"          TEXT,
  ADD COLUMN "supplier"       TEXT,
  -- Distinct de `reference`, qui porte le numéro du CHÈQUE. On cherche parfois
  -- « la facture 2026-114 », parfois « le chèque 774312 » : deux pièces, deux
  -- colonnes.
  ADD COLUMN "invoiceNumber"  TEXT,
  ADD COLUMN "academicYearId" TEXT,
  ADD COLUMN "createdById"    TEXT,
  ADD COLUMN "createdByLabel" TEXT;

-- SetNull : archiver une année scolaire ne doit pas effacer ses dépenses. En
-- cascade, clore un exercice ferait disparaître ses charges des totaux — et
-- personne ne s'en apercevrait avant le bilan suivant.
ALTER TABLE "expenses"
  ADD CONSTRAINT "expenses_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "expenses_schoolId_academicYearId_idx"
  ON "expenses" ("schoolId", "academicYearId");

-- Les pièces jointes : facture scannée, bon de commande, reçu.
--
-- Dépôt LIBRE, comme le dossier d'un employé : un libellé saisi au moment de
-- déposer, et rien n'est déclaré obligatoire. Une dépense sans justificatif
-- n'est pas refusée — beaucoup n'en ont pas — mais la colonne « Fichiers » dit
-- d'un coup d'œil lesquelles en ont un.
CREATE TABLE "expense_documents" (
  "id"              TEXT NOT NULL,
  "schoolId"        TEXT NOT NULL,
  "expenseId"       TEXT NOT NULL,
  "label"           TEXT NOT NULL,
  "objectKey"       TEXT NOT NULL,
  "fileName"        TEXT NOT NULL,
  "contentType"     TEXT,
  "size"            INTEGER,
  "uploadedById"    TEXT,
  "uploadedByLabel" TEXT,
  "uploadedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "expense_documents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "expense_documents_expenseId_uploadedAt_idx"
  ON "expense_documents" ("expenseId", "uploadedAt");
CREATE INDEX "expense_documents_schoolId_idx" ON "expense_documents" ("schoolId");

ALTER TABLE "expense_documents"
  ADD CONSTRAINT "expense_documents_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expense_documents"
  ADD CONSTRAINT "expense_documents_expenseId_fkey"
  FOREIGN KEY ("expenseId") REFERENCES "expenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Les dépenses déjà saisies n'ont pas d'intitulé. On leur donne celui de leur
-- rubrique plutôt que de les laisser vides : c'est ce que l'écran affichait
-- jusqu'ici, donc rien ne change à la lecture — et une ligne sans titre serait
-- illisible dans la nouvelle première colonne.
UPDATE "expenses" SET "label" = COALESCE("rubriqueLabel", 'Dépense') WHERE "label" IS NULL;
