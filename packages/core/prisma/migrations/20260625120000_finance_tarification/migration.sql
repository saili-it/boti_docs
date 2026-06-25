-- Tarification: Services (catalog), GrilleTarif (price per niveau + obligatoire),
-- DiscountReason (motifs), Discount (remises). All école-scoped.

-- CreateTable
CREATE TABLE "services" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grille_tarifs" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "obligatoire" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grille_tarifs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discount_reasons" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discount_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discounts" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'percent',
    "value" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reasonId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "services_schoolId_idx" ON "services"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "services_schoolId_name_key" ON "services"("schoolId", "name");

-- CreateIndex
CREATE INDEX "grille_tarifs_schoolId_levelId_idx" ON "grille_tarifs"("schoolId", "levelId");

-- CreateIndex
CREATE UNIQUE INDEX "grille_tarifs_serviceId_levelId_key" ON "grille_tarifs"("serviceId", "levelId");

-- CreateIndex
CREATE INDEX "discount_reasons_schoolId_idx" ON "discount_reasons"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "discount_reasons_schoolId_name_key" ON "discount_reasons"("schoolId", "name");

-- CreateIndex
CREATE INDEX "discounts_schoolId_idx" ON "discounts"("schoolId");

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grille_tarifs" ADD CONSTRAINT "grille_tarifs_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grille_tarifs" ADD CONSTRAINT "grille_tarifs_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grille_tarifs" ADD CONSTRAINT "grille_tarifs_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discount_reasons" ADD CONSTRAINT "discount_reasons_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discounts" ADD CONSTRAINT "discounts_reasonId_fkey" FOREIGN KEY ("reasonId") REFERENCES "discount_reasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
