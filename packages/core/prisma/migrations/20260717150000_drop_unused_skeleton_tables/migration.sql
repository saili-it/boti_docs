-- Drop the 8 skeleton tables created by the initial scaffolding but never used
-- by any code. The future pedagogic module (subjects, evaluations, grades,
-- attendance, teachers) and communication module (chat threads, messages) will
-- define their own schemas when they are actually built. Children first.

DROP TABLE IF EXISTS "grades";
DROP TABLE IF EXISTS "evaluations";
DROP TABLE IF EXISTS "attendances";
DROP TABLE IF EXISTS "subjects";
DROP TABLE IF EXISTS "teachers";
DROP TABLE IF EXISTS "messages";
DROP TABLE IF EXISTS "chat_threads";
DROP TABLE IF EXISTS "tasks";
