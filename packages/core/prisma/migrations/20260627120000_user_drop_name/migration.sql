-- A User is login access, not a person. Identity (name, phone) comes from the
-- linked Employee; standalone logins display by email. Drop the redundant
-- person-fields from users.
ALTER TABLE "users" DROP COLUMN "firstName",
DROP COLUMN "lastName",
DROP COLUMN "phone";
