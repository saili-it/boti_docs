-- users.role and user_schools.role referenced roles.name by convention only —
-- nothing stopped writing a role that doesn't exist. Make them real FKs.
-- Role renames cascade; deleting a role still in use is blocked.

-- Postgres wants an index on the referenced column set beyond the unique? roles.name
-- is already UNIQUE (roles_name_key) — sufficient as FK target.

ALTER TABLE "users"
  ADD CONSTRAINT "users_role_fkey" FOREIGN KEY ("role") REFERENCES "roles"("name")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_schools"
  ADD CONSTRAINT "user_schools_role_fkey" FOREIGN KEY ("role") REFERENCES "roles"("name")
  ON DELETE RESTRICT ON UPDATE CASCADE;
