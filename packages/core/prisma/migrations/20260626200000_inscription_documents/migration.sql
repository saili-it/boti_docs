-- Inscription documents: configurable DocumentType (per école) + the uploaded
-- InscriptionDocument files (stored in MinIO, key kept here).

-- CreateTable
CREATE TABLE "document_types" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscription_documents" (
    "id" TEXT NOT NULL,
    "inscriptionId" TEXT NOT NULL,
    "documentTypeId" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT,
    "size" INTEGER,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inscription_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "document_types_schoolId_idx" ON "document_types"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "document_types_schoolId_name_key" ON "document_types"("schoolId", "name");

-- CreateIndex
CREATE INDEX "inscription_documents_inscriptionId_idx" ON "inscription_documents"("inscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "inscription_documents_inscriptionId_documentTypeId_key" ON "inscription_documents"("inscriptionId", "documentTypeId");

-- AddForeignKey
ALTER TABLE "document_types" ADD CONSTRAINT "document_types_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription_documents" ADD CONSTRAINT "inscription_documents_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES "inscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription_documents" ADD CONSTRAINT "inscription_documents_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES "document_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
