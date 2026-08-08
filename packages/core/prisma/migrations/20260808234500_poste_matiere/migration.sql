-- La matière enseignée par un poste de professeur.
--
-- « Professeur d'arabe » écrit en toutes lettres suffit à un humain, pas à une
-- requête : l'emploi du temps devra demander « qui peut enseigner l'arabe ? »
-- et une comparaison de chaînes trouverait « prof d'arab » à côté. C'est le
-- même argument qui a fait créer ce référentiel.
--
-- Vers l'UNITÉ et non la discipline : « Arabe » est une unité (« Matières
-- littéraires » est la discipline, et personne ne dit « professeur de matières
-- littéraires »).
--
-- SetNull : retirer une unité du référentiel ne doit pas effacer le poste. Son
-- libellé porte déjà le sens pour un lecteur ; seule la requête perd son lien.

ALTER TABLE "postes" ADD COLUMN "uniteId" TEXT;
ALTER TABLE "postes" ADD CONSTRAINT "postes_uniteId_fkey"
  FOREIGN KEY ("uniteId") REFERENCES "unites"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "postes_schoolId_uniteId_idx" ON "postes"("schoolId", "uniteId");
