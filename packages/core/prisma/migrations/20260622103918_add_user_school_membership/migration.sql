-- CreateTable
CREATE TABLE "user_schools" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_schools_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_schools_userId_idx" ON "user_schools"("userId");

-- CreateIndex
CREATE INDEX "user_schools_schoolId_idx" ON "user_schools"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "user_schools_userId_schoolId_key" ON "user_schools"("userId", "schoolId");

-- AddForeignKey
ALTER TABLE "user_schools" ADD CONSTRAINT "user_schools_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_schools" ADD CONSTRAINT "user_schools_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
