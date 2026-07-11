-- CreateTable
CREATE TABLE "expense_rubriques" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expense_rubriques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "rubriqueId" TEXT,
    "rubriqueLabel" TEXT,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "spentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "method" TEXT NOT NULL DEFAULT 'cash',
    "reference" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "expense_rubriques_schoolId_category_idx" ON "expense_rubriques"("schoolId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "expense_rubriques_schoolId_category_name_key" ON "expense_rubriques"("schoolId", "category", "name");

-- CreateIndex
CREATE INDEX "expenses_schoolId_category_idx" ON "expenses"("schoolId", "category");

-- CreateIndex
CREATE INDEX "expenses_schoolId_spentAt_idx" ON "expenses"("schoolId", "spentAt");

-- AddForeignKey
ALTER TABLE "expense_rubriques" ADD CONSTRAINT "expense_rubriques_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_rubriqueId_fkey" FOREIGN KEY ("rubriqueId") REFERENCES "expense_rubriques"("id") ON DELETE SET NULL ON UPDATE CASCADE;
