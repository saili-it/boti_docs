-- Une épreuve peut viser UNE MATIÈRE, pas seulement son unité.
--
-- Une unité « Arabe » regroupe la lecture, l expression écrite et les phénomènes
-- linguistiques. L école décide lesquelles se contrôlent SÉPARÉMENT : deux
-- matières évaluées, ce sont deux épreuves et deux dates, pas une seule note
-- pour l unité entière.
--
-- « evaluee » est FAUX par défaut : jusqu ici tout se contrôlait à l unité, et
-- l allumer pour toutes ferait apparaître d un coup des dizaines de créneaux
-- vides qu aucune école n a demandés.
--
-- « subjectId » est NULLABLE, et null garde son sens : l épreuve porte sur
-- l unité entière. Les évaluations déjà posées restent donc valides et
-- inchangées — aucune reprise de données.
--
-- SET NULL avec le libellé recopié, comme partout ailleurs : retirer une
-- matière du référentiel ne doit pas effacer les épreuves qu on y a passées.

-- AlterTable
ALTER TABLE "evaluations" ADD COLUMN     "subjectId" TEXT,
ADD COLUMN     "subjectLabel" TEXT;

-- AlterTable
ALTER TABLE "programmation_matieres" ADD COLUMN     "evaluee" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
