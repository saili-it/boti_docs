-- Guardian (tuteur) relationship captured at inscription step 1. On sign() the
-- created Student's primary StudentGuardian uses it (NULL -> "tuteur" in code).
ALTER TABLE "inscriptions" ADD COLUMN "guardianRelationship" TEXT;
