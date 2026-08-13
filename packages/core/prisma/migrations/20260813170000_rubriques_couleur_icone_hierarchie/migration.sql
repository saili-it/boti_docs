-- Les rubriques de dépense : une couleur, une icône, et un niveau de
-- regroupement.
--
-- La liste était plate sous quatre catégories fixes. Une école range pourtant
-- ses charges par familles — « Salaires et compensations » réunit l'avance sur
-- salaire et le prêt à l'équipe — et cherche une rubrique dans une liste de
-- trente à l'œil, pas en lisant.
--
-- LES QUATRE CATÉGORIES RESTENT L'AXE HAUT, et ce n'est pas de la prudence :
-- `Expense.category` alimente le récapitulatif et le filtre des dépenses. La
-- hiérarchie s'ajoute DESSOUS. Rien de ce qui existe ne change de sens.
--
-- DEUX NIVEAUX, bornés par le service : une sous-rubrique ne peut pas en
-- contenir. Cette liste sert à saisir une dépense, et un arbre profond se
-- parcourt mal dans un sélecteur.

ALTER TABLE "expense_rubriques"
  ADD COLUMN "color"    TEXT,
  -- Clé d'objet MinIO, comme `employees.photo` — jamais le fichier lui-même.
  ADD COLUMN "icon"     TEXT,
  ADD COLUMN "parentId" TEXT,
  ADD COLUMN "order"    INTEGER NOT NULL DEFAULT 0;

-- SetNull et non Cascade : supprimer un regroupement fait REMONTER ses
-- sous-rubriques d'un cran. En cascade, il emporterait des libellés encore
-- attachés à des dépenses enregistrées, et l'historique perdrait ses intitulés.
ALTER TABLE "expense_rubriques"
  ADD CONSTRAINT "expense_rubriques_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "expense_rubriques"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "expense_rubriques_parentId_idx" ON "expense_rubriques" ("parentId");
