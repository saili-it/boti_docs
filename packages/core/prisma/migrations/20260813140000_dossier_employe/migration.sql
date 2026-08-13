-- Le dossier de l'employé : sa photo, et ses pièces.
--
-- La fiche employé ne portait qu'un état civil. Le CV, la CIN, le diplôme et
-- le contrat signé vivaient hors du produit — dans un dossier partagé, une
-- boîte mail, un classeur.
--
-- DEUX montages différents, empruntés à ce qui existe déjà :
--
--   la PHOTO      une colonne qui porte la CLÉ MinIO, comme `Student.photo`.
--                 Une seule par personne, remplacée à chaque dépôt.
--
--   les PIÈCES    une table, comme `InscriptionDocument` — mais SANS
--                 `documentTypeId`. L'école a choisi le dépôt libre : on nomme
--                 la pièce au moment de la déposer, et rien n'est déclaré
--                 « attendu ». Il n'y a donc aucune notion de dossier
--                 incomplet, et c'est assumé.

ALTER TABLE "employees" ADD COLUMN "photo" TEXT;

CREATE TABLE "employee_documents" (
  "id"              TEXT NOT NULL,
  "schoolId"        TEXT NOT NULL,
  "employeeId"      TEXT NOT NULL,
  "label"           TEXT NOT NULL,
  "objectKey"       TEXT NOT NULL,
  "fileName"        TEXT NOT NULL,
  "contentType"     TEXT,
  "size"            INTEGER,
  "uploadedById"    TEXT,
  "uploadedByLabel" TEXT,
  "uploadedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "employee_documents_pkey" PRIMARY KEY ("id")
);

-- La requête chaude : les pièces d'UNE fiche, la plus récente en tête.
CREATE INDEX "employee_documents_employeeId_uploadedAt_idx"
  ON "employee_documents" ("employeeId", "uploadedAt");
CREATE INDEX "employee_documents_schoolId_idx"
  ON "employee_documents" ("schoolId");

-- CASCADE des deux côtés : une pièce n'a aucun sens sans sa fiche, et une
-- fiche supprimée ne doit pas laisser des objets orphelins que plus rien ne
-- référence — personne n'irait les chercher dans MinIO.
ALTER TABLE "employee_documents"
  ADD CONSTRAINT "employee_documents_schoolId_fkey"
  FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "employee_documents"
  ADD CONSTRAINT "employee_documents_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;
