-- L'appel, séance par séance.
--
-- La feuille est (COURS, DATE) : l'emploi du temps porte déjà la classe, la
-- matière, l'horaire et LE PROFESSEUR, donc identifier la feuille par le cours
-- fait tomber trois saisies et rend calculable « quelles feuilles manquent ».
--
-- Trois choix qui se lisent dans les contraintes ci-dessous :
--   - coursId et classId en SET NULL, avec les libellés recopiés : supprimer un
--     cours ou une classe ne doit pas effacer l'histoire des absences ;
--   - UNE feuille par (cours, jour) : refaire l'appel MET À JOUR, sinon deux
--     appels du même cours donneraient deux effectifs et deux vérités ;
--   - une seule ligne par élève et par feuille : absent ET en retard à la même
--     séance n'a pas de sens, et deux lignes le compteraient deux fois.
--
-- On n'écrit QUE l'exception : « présent » se déduit de l'effectif figé moins
-- les lignes saisies. Écrire chaque présence ferait 864 000 lignes par an et
-- par école pour dire « rien à signaler ».

-- CreateTable
CREATE TABLE "roll_calls" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "coursId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "classId" TEXT,
    "classLabel" TEXT NOT NULL,
    "uniteLabel" TEXT NOT NULL,
    "uniteColorBg" TEXT,
    "teacherId" TEXT,
    "teacherLabel" TEXT,
    "weekday" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "expectedCount" INTEGER NOT NULL,
    "takenById" TEXT,
    "takenByLabel" TEXT NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roll_calls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_entries" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "rollCallId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "minutes" INTEGER,
    "justified" BOOLEAN NOT NULL DEFAULT false,
    "justifiedAt" TIMESTAMP(3),
    "justifiedById" TEXT,
    "justifiedByLabel" TEXT,
    "justificationNote" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "justification_requests" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'pending',
    "reason" TEXT NOT NULL,
    "submittedById" TEXT,
    "submittedByLabel" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" TEXT,
    "decidedByLabel" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "justification_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "roll_calls_schoolId_date_idx" ON "roll_calls"("schoolId", "date");

-- CreateIndex
CREATE INDEX "roll_calls_schoolId_academicYearId_classId_date_idx" ON "roll_calls"("schoolId", "academicYearId", "classId", "date");

-- CreateIndex
CREATE INDEX "roll_calls_schoolId_teacherId_date_idx" ON "roll_calls"("schoolId", "teacherId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "roll_calls_coursId_date_key" ON "roll_calls"("coursId", "date");

-- CreateIndex
CREATE INDEX "attendance_entries_schoolId_studentId_date_idx" ON "attendance_entries"("schoolId", "studentId", "date");

-- CreateIndex
CREATE INDEX "attendance_entries_schoolId_date_justified_idx" ON "attendance_entries"("schoolId", "date", "justified");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_entries_rollCallId_studentId_key" ON "attendance_entries"("rollCallId", "studentId");

-- CreateIndex
CREATE INDEX "justification_requests_schoolId_state_submittedAt_idx" ON "justification_requests"("schoolId", "state", "submittedAt");

-- CreateIndex
CREATE INDEX "justification_requests_entryId_idx" ON "justification_requests"("entryId");

-- AddForeignKey
ALTER TABLE "roll_calls" ADD CONSTRAINT "roll_calls_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_calls" ADD CONSTRAINT "roll_calls_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_calls" ADD CONSTRAINT "roll_calls_coursId_fkey" FOREIGN KEY ("coursId") REFERENCES "cours"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_calls" ADD CONSTRAINT "roll_calls_classId_fkey" FOREIGN KEY ("classId") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roll_calls" ADD CONSTRAINT "roll_calls_takenById_fkey" FOREIGN KEY ("takenById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_entries" ADD CONSTRAINT "attendance_entries_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_entries" ADD CONSTRAINT "attendance_entries_rollCallId_fkey" FOREIGN KEY ("rollCallId") REFERENCES "roll_calls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_entries" ADD CONSTRAINT "attendance_entries_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_entries" ADD CONSTRAINT "attendance_entries_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "justification_requests" ADD CONSTRAINT "justification_requests_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "justification_requests" ADD CONSTRAINT "justification_requests_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "attendance_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
