-- Extend Student with the full profile fields captured by the "Nouvel élève"
-- form (Arabic name, birthplace, contact, quartier, previous school, matricule,
-- inscription/entry dates). Matricule is unique per école (NULLs exempt).
ALTER TABLE "students" ADD COLUMN "firstNameAr"     TEXT;
ALTER TABLE "students" ADD COLUMN "lastNameAr"      TEXT;
ALTER TABLE "students" ADD COLUMN "birthPlace"      TEXT;
ALTER TABLE "students" ADD COLUMN "matricule"       TEXT;
ALTER TABLE "students" ADD COLUMN "cin"             TEXT;
ALTER TABLE "students" ADD COLUMN "email"           TEXT;
ALTER TABLE "students" ADD COLUMN "phone"           TEXT;
ALTER TABLE "students" ADD COLUMN "address"         TEXT;
ALTER TABLE "students" ADD COLUMN "quartier"        TEXT;
ALTER TABLE "students" ADD COLUMN "previousSchool"  TEXT;
ALTER TABLE "students" ADD COLUMN "inscriptionDate" TIMESTAMP(3);
ALTER TABLE "students" ADD COLUMN "entryDate"       TIMESTAMP(3);

CREATE UNIQUE INDEX "students_schoolId_matricule_key" ON "students"("schoolId", "matricule");
