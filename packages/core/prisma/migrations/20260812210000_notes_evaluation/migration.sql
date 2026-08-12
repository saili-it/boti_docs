-- Les notes d une épreuve.
--
-- TROIS ÉTATS, ET ILS NE SE CONFONDENT PAS :
--   pas de ligne       → l élève n a pas encore été noté
--   absent = true      → il n était pas là ; aucune note n est à attendre
--   value renseignée   → sa note
--
-- Écraser les deux premiers en un zéro est l erreur qui coûte le plus cher :
-- « non saisi » deviendrait « zéro », et la moyenne d une classe à moitié
-- corrigée s effondrerait sans que personne ne comprenne pourquoi.
--
-- Une seule note par élève et par épreuve : deux lignes la compteraient deux
-- fois dans la moyenne, et rien à l écran ne le montrerait.
--
-- La MOYENNE n est pas stockée. Elle se recalcule, et une valeur figée se met à
-- mentir dès qu une note est corrigée.

-- CreateTable
CREATE TABLE "evaluation_notes" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "evaluationId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "value" DOUBLE PRECISION,
    "absent" BOOLEAN NOT NULL DEFAULT false,
    "appreciation" TEXT,
    "copiePath" TEXT,
    "copieName" TEXT,
    "savedById" TEXT,
    "savedByLabel" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evaluation_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "evaluation_notes_schoolId_studentId_idx" ON "evaluation_notes"("schoolId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "evaluation_notes_evaluationId_studentId_key" ON "evaluation_notes"("evaluationId", "studentId");

-- AddForeignKey
ALTER TABLE "evaluation_notes" ADD CONSTRAINT "evaluation_notes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_notes" ADD CONSTRAINT "evaluation_notes_evaluationId_fkey" FOREIGN KEY ("evaluationId") REFERENCES "evaluations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_notes" ADD CONSTRAINT "evaluation_notes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_notes" ADD CONSTRAINT "evaluation_notes_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
