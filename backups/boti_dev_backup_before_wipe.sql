--
-- PostgreSQL database dump
--

\restrict bhMRLUrbF2DPTcKBMF4fZ1tOT07QcxUc0PmpFL9zkVmGJbCGKkxtpEl6s5QkPuY

-- Dumped from database version 15.18
-- Dumped by pg_dump version 15.18

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _bak_parents; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public._bak_parents (
    id text,
    "userId" text,
    "createdAt" timestamp(3) without time zone,
    "updatedAt" timestamp(3) without time zone,
    address text,
    email text,
    "firstName" text,
    "lastName" text,
    phone text,
    "schoolId" text
);


ALTER TABLE public._bak_parents OWNER TO boti_user;

--
-- Name: _bak_student_guardians; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public._bak_student_guardians (
    id text,
    "studentId" text,
    "parentId" text,
    relationship text,
    "isPrimary" boolean,
    "createdAt" timestamp(3) without time zone,
    "updatedAt" timestamp(3) without time zone
);


ALTER TABLE public._bak_student_guardians OWNER TO boti_user;

--
-- Name: _bak_students; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public._bak_students (
    id text,
    "schoolId" text,
    "parentId" text,
    "firstName" text,
    "lastName" text,
    "dateOfBirth" timestamp(3) without time zone,
    "masarCode" text,
    gender text,
    photo text,
    "createdAt" timestamp(3) without time zone,
    "updatedAt" timestamp(3) without time zone,
    "archiveReason" text,
    "archivedAt" timestamp(3) without time zone,
    status text
);


ALTER TABLE public._bak_students OWNER TO boti_user;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO boti_user;

--
-- Name: academic_years; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.academic_years (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    label text NOT NULL,
    "startDate" timestamp(3) without time zone NOT NULL,
    "endDate" timestamp(3) without time zone NOT NULL,
    "isCurrent" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    "reopenedAt" timestamp(3) without time zone
);


ALTER TABLE public.academic_years OWNER TO boti_user;

--
-- Name: bank_accounts; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.bank_accounts (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    banque text NOT NULL,
    agence text,
    rib text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.bank_accounts OWNER TO boti_user;

--
-- Name: classes; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.classes (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "levelId" text NOT NULL,
    "academicYearId" text NOT NULL,
    "siteId" text,
    section text NOT NULL,
    "displayName" text NOT NULL,
    capacity integer DEFAULT 30 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "masarTitle" text,
    "archiveReason" text,
    "archivedAt" timestamp(3) without time zone,
    status text DEFAULT 'active'::text NOT NULL
);


ALTER TABLE public.classes OWNER TO boti_user;

--
-- Name: discount_reasons; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.discount_reasons (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    name text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.discount_reasons OWNER TO boti_user;

--
-- Name: discounts; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.discounts (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    name text NOT NULL,
    type text DEFAULT 'percent'::text NOT NULL,
    value numeric(10,2) DEFAULT 0 NOT NULL,
    "reasonId" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.discounts OWNER TO boti_user;

--
-- Name: document_types; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.document_types (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    name text NOT NULL,
    required boolean DEFAULT true NOT NULL,
    "order" integer DEFAULT 0 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    category text DEFAULT 'inscription'::text NOT NULL
);


ALTER TABLE public.document_types OWNER TO boti_user;

--
-- Name: employees; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.employees (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    email text,
    phone text,
    "jobTitle" text,
    type text DEFAULT 'staff'::text NOT NULL,
    "hireDate" timestamp(3) without time zone,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "archiveReason" text,
    "archivedAt" timestamp(3) without time zone,
    status text DEFAULT 'active'::text NOT NULL
);


ALTER TABLE public.employees OWNER TO boti_user;

--
-- Name: end_of_year_decisions; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.end_of_year_decisions (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "studentId" text NOT NULL,
    "fromYearId" text NOT NULL,
    "toYearId" text,
    decision text DEFAULT 'pending'::text NOT NULL,
    motif text,
    "inscriptionId" text,
    "decidedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.end_of_year_decisions OWNER TO boti_user;

--
-- Name: enrollment_objectives; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.enrollment_objectives (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "academicYearId" text NOT NULL,
    "levelId" text NOT NULL,
    "targetClasses" integer DEFAULT 0 NOT NULL,
    "targetAvgPerClass" integer DEFAULT 0 NOT NULL,
    "targetHeadcount" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.enrollment_objectives OWNER TO boti_user;

--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.enrollments (
    id text NOT NULL,
    "studentId" text NOT NULL,
    "classId" text,
    "academicYearId" text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "levelId" text NOT NULL,
    "schoolId" text NOT NULL
);


ALTER TABLE public.enrollments OWNER TO boti_user;

--
-- Name: expense_rubriques; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.expense_rubriques (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    category text NOT NULL,
    name text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.expense_rubriques OWNER TO boti_user;

--
-- Name: expenses; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.expenses (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    category text NOT NULL,
    "rubriqueId" text,
    "rubriqueLabel" text,
    amount numeric(10,2) DEFAULT 0 NOT NULL,
    "spentAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    method text DEFAULT 'cash'::text NOT NULL,
    reference text,
    note text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.expenses OWNER TO boti_user;

--
-- Name: facture_lines; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.facture_lines (
    id text NOT NULL,
    "factureId" text NOT NULL,
    "serviceId" text,
    label text NOT NULL,
    amount numeric(10,2) DEFAULT 0 NOT NULL,
    obligatoire boolean DEFAULT true NOT NULL
);


ALTER TABLE public.facture_lines OWNER TO boti_user;

--
-- Name: factures; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.factures (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "inscriptionId" text NOT NULL,
    number text NOT NULL,
    "totalAmount" numeric(10,2) DEFAULT 0 NOT NULL,
    "paidAmount" numeric(10,2) DEFAULT 0 NOT NULL,
    status text DEFAULT 'unpaid'::text NOT NULL,
    "signedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.factures OWNER TO boti_user;

--
-- Name: grille_tarifs; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.grille_tarifs (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "serviceId" text NOT NULL,
    "levelId" text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    obligatoire boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.grille_tarifs OWNER TO boti_user;

--
-- Name: groups; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.groups (
    id text NOT NULL,
    name text NOT NULL,
    code text,
    address text,
    phone text,
    email text,
    logo text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.groups OWNER TO boti_user;

--
-- Name: inscription_documents; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.inscription_documents (
    id text NOT NULL,
    "inscriptionId" text NOT NULL,
    "documentTypeId" text NOT NULL,
    "objectKey" text NOT NULL,
    "fileName" text NOT NULL,
    "contentType" text,
    size integer,
    "uploadedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.inscription_documents OWNER TO boti_user;

--
-- Name: inscription_services; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.inscription_services (
    id text NOT NULL,
    "inscriptionId" text NOT NULL,
    "serviceId" text NOT NULL,
    obligatoire boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.inscription_services OWNER TO boti_user;

--
-- Name: inscriptions; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.inscriptions (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "academicYearId" text NOT NULL,
    "levelId" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    "dateOfBirth" timestamp(3) without time zone,
    gender text,
    "masarCode" text,
    "contactName" text,
    "contactPhone" text,
    "contactEmail" text,
    notes text,
    status text DEFAULT 'pending_validation'::text NOT NULL,
    "preinscriptionId" text,
    "studentId" text,
    "enrollmentId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    type text DEFAULT 'new'::text NOT NULL,
    address text,
    "birthPlace" text,
    "entryDate" timestamp(3) without time zone,
    "firstNameAr" text,
    "frenchLanguage" boolean DEFAULT false NOT NULL,
    "inscriptionDate" timestamp(3) without time zone,
    "lastNameAr" text,
    matricule text,
    "previousSchool" text,
    "prospectId" text,
    "admissionResult" text,
    "directionDecision" text,
    "discountNote" text,
    "discountReason" text,
    "discountType" text,
    "discountValue" double precision,
    "rejectionReason" text,
    "guardianRelationship" text
);


ALTER TABLE public.inscriptions OWNER TO boti_user;

--
-- Name: level_tuitions; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.level_tuitions (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "levelId" text NOT NULL,
    amount numeric(10,2) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.level_tuitions OWNER TO boti_user;

--
-- Name: levels; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.levels (
    id text NOT NULL,
    cycle text NOT NULL,
    "labelFr" text NOT NULL,
    "labelAr" text,
    "labelMassar" text,
    "order" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    code text,
    "isActive" boolean DEFAULT true NOT NULL,
    "nextLevelId" text
);


ALTER TABLE public.levels OWNER TO boti_user;

--
-- Name: parents; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.parents (
    id text NOT NULL,
    "userId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    address text,
    email text,
    "firstName" text,
    "lastName" text,
    phone text,
    "schoolId" text
);


ALTER TABLE public.parents OWNER TO boti_user;

--
-- Name: payments; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.payments (
    id text NOT NULL,
    "factureId" text NOT NULL,
    amount numeric(10,2) NOT NULL,
    method text DEFAULT 'cash'::text NOT NULL,
    reference text,
    "paidAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    note text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.payments OWNER TO boti_user;

--
-- Name: period_template_slots; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.period_template_slots (
    id text NOT NULL,
    "templateId" text NOT NULL,
    "order" integer NOT NULL,
    "startDay" integer NOT NULL,
    "startMonth" integer NOT NULL,
    "endDay" integer NOT NULL,
    "endMonth" integer NOT NULL
);


ALTER TABLE public.period_template_slots OWNER TO boti_user;

--
-- Name: period_templates; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.period_templates (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    cycle text NOT NULL,
    type text DEFAULT 'Semestre'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.period_templates OWNER TO boti_user;

--
-- Name: periods; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.periods (
    id text NOT NULL,
    "academicYearId" text NOT NULL,
    type text DEFAULT 'Semestre'::text NOT NULL,
    label text NOT NULL,
    "startDate" timestamp(3) without time zone NOT NULL,
    "endDate" timestamp(3) without time zone NOT NULL,
    "order" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    cycle text NOT NULL
);


ALTER TABLE public.periods OWNER TO boti_user;

--
-- Name: preinscriptions; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.preinscriptions (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "academicYearId" text NOT NULL,
    "levelId" text,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    "contactName" text,
    "contactPhone" text,
    "contactEmail" text,
    notes text,
    status text DEFAULT 'pending'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "appointmentAt" timestamp(3) without time zone,
    "followupNote" text,
    "lastContactedAt" timestamp(3) without time zone,
    "lostReason" text
);


ALTER TABLE public.preinscriptions OWNER TO boti_user;

--
-- Name: prospects; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.prospects (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    phone text,
    email text,
    address text,
    source text NOT NULL,
    "sourceDetail" text,
    "parentId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.prospects OWNER TO boti_user;

--
-- Name: receipts; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.receipts (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "factureId" text NOT NULL,
    number text NOT NULL,
    amount numeric(10,2) DEFAULT 0 NOT NULL,
    "issuedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.receipts OWNER TO boti_user;

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.role_permissions (
    id text NOT NULL,
    "roleId" text NOT NULL,
    permission text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "schoolId" text NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO boti_user;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.roles (
    id text NOT NULL,
    name text NOT NULL,
    label text NOT NULL,
    "isSystem" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.roles OWNER TO boti_user;

--
-- Name: rooms; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.rooms (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "siteId" text,
    name text NOT NULL,
    code text,
    capacity integer DEFAULT 30 NOT NULL,
    type text DEFAULT 'classroom'::text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.rooms OWNER TO boti_user;

--
-- Name: schools; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.schools (
    id text NOT NULL,
    name text NOT NULL,
    address text,
    phone text,
    email text,
    logo text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "groupId" text NOT NULL,
    "nAutorisation" text,
    ville text
);


ALTER TABLE public.schools OWNER TO boti_user;

--
-- Name: services; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.services (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    name text NOT NULL,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    frequency text DEFAULT 'mensuel'::text NOT NULL
);


ALTER TABLE public.services OWNER TO boti_user;

--
-- Name: sites; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.sites (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    name text NOT NULL,
    address text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    description text,
    email text,
    gsm text,
    "isActive" boolean DEFAULT true NOT NULL
);


ALTER TABLE public.sites OWNER TO boti_user;

--
-- Name: student_exit_documents; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.student_exit_documents (
    id text NOT NULL,
    "decisionId" text NOT NULL,
    "documentTypeId" text NOT NULL,
    "handedOver" boolean DEFAULT false NOT NULL,
    "objectKey" text,
    "fileName" text,
    "handedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.student_exit_documents OWNER TO boti_user;

--
-- Name: student_guardians; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.student_guardians (
    id text NOT NULL,
    "studentId" text NOT NULL,
    "parentId" text NOT NULL,
    relationship text NOT NULL,
    "isPrimary" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.student_guardians OWNER TO boti_user;

--
-- Name: students; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.students (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "parentId" text,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    "dateOfBirth" timestamp(3) without time zone,
    "masarCode" text,
    gender text,
    photo text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "archiveReason" text,
    "archivedAt" timestamp(3) without time zone,
    status text DEFAULT 'active'::text NOT NULL
);


ALTER TABLE public.students OWNER TO boti_user;

--
-- Name: test_answers; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.test_answers (
    id text NOT NULL,
    "attemptId" text NOT NULL,
    "questionId" text NOT NULL,
    "selectedOptionIds" text[],
    "awardedPoints" double precision DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.test_answers OWNER TO boti_user;

--
-- Name: test_attempts; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.test_attempts (
    id text NOT NULL,
    "inscriptionId" text NOT NULL,
    "templateId" text NOT NULL,
    token text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    score double precision,
    "maxScore" double precision,
    "scorePercent" double precision,
    "submittedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.test_attempts OWNER TO boti_user;

--
-- Name: test_options; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.test_options (
    id text NOT NULL,
    "questionId" text NOT NULL,
    text text NOT NULL,
    "isCorrect" boolean DEFAULT false NOT NULL,
    "order" integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.test_options OWNER TO boti_user;

--
-- Name: test_questions; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.test_questions (
    id text NOT NULL,
    "templateId" text NOT NULL,
    text text NOT NULL,
    note text,
    points double precision DEFAULT 1 NOT NULL,
    "order" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.test_questions OWNER TO boti_user;

--
-- Name: test_templates; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.test_templates (
    id text NOT NULL,
    "schoolId" text NOT NULL,
    "levelId" text NOT NULL,
    title text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.test_templates OWNER TO boti_user;

--
-- Name: user_schools; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.user_schools (
    id text NOT NULL,
    "userId" text NOT NULL,
    "schoolId" text NOT NULL,
    role text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.user_schools OWNER TO boti_user;

--
-- Name: users; Type: TABLE; Schema: public; Owner: boti_user
--

CREATE TABLE public.users (
    id text NOT NULL,
    "schoolId" text,
    email text NOT NULL,
    password text NOT NULL,
    role text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "employeeId" text
);


ALTER TABLE public.users OWNER TO boti_user;

--
-- Data for Name: _bak_parents; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public._bak_parents (id, "userId", "createdAt", "updatedAt", address, email, "firstName", "lastName", phone, "schoolId") FROM stdin;
cmr86g6ka001cg4t1kzibr43o	\N	2026-07-05 19:21:35.291	2026-07-05 19:21:35.291	BVCX	DFGSD@gmail.com	parent 1	parent 1	1234567890	cmr81j0f800021333yo231pba
cmri3jjt8002j5oynnqw5oa1g	\N	2026-07-12 17:57:55.34	2026-07-12 17:57:55.34	CALIFORNIA	\N	AMINE	MOTANABI	0987654321	cmr81j0f800021333yo231pba
cmri4sgts000lzz0r2rntv384	\N	2026-07-12 18:32:50.992	2026-07-12 18:32:50.992	california	shami@gmail.com	karima	shami	0987654321	cmr81j0f800021333yo231pba
cmri4r73r000gzz0rtw75okzr	\N	2026-07-12 18:31:51.735	2026-07-12 20:05:27.995	california	motanabi@gmail.com	amine	MOTANABI	0987654321	cmr81j0f800021333yo231pba
\.


--
-- Data for Name: _bak_student_guardians; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public._bak_student_guardians (id, "studentId", "parentId", relationship, "isPrimary", "createdAt", "updatedAt") FROM stdin;
cmri4sgtw000nzz0r1qpfygba	cmri3jjtg002l5oynri19dp1n	cmri4sgts000lzz0r2rntv384	mere	f	2026-07-12 18:32:50.996	2026-07-12 20:05:27.998
cmri4r73v000izz0razng53yu	cmri3jjtg002l5oynri19dp1n	cmri4r73r000gzz0rtw75okzr	pere	t	2026-07-12 18:31:51.739	2026-07-12 20:05:28
cmri89sr6005513k7vfmj7wj1	cmri89sr3005313k7wo7ezi5n	cmri3jjt8002j5oynnqw5oa1g	pere	t	2026-07-12 20:10:18.451	2026-07-12 20:10:18.451
cmri8ay5d005a13k71cfmtsg1	cmri89sr3005313k7wo7ezi5n	cmri4r73r000gzz0rtw75okzr	pere	f	2026-07-12 20:11:12.097	2026-07-12 20:11:12.097
\.


--
-- Data for Name: _bak_students; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public._bak_students (id, "schoolId", "parentId", "firstName", "lastName", "dateOfBirth", "masarCode", gender, photo, "createdAt", "updatedAt", "archiveReason", "archivedAt", status) FROM stdin;
cmri3jjtg002l5oynri19dp1n	cmr81j0f800021333yo231pba	cmri4r73r000gzz0rtw75okzr	ahmad	motanabi	2023-01-12 00:00:00	123456789	M	\N	2026-07-12 17:57:55.348	2026-07-12 20:05:28.008	\N	\N	active
cmri89sr3005313k7wo7ezi5n	cmr81j0f800021333yo231pba	cmri3jjt8002j5oynnqw5oa1g	salma	motanabi	2023-01-02 00:00:00	azertyz	F	\N	2026-07-12 20:10:18.447	2026-07-12 20:11:12.102	\N	\N	active
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
bd30c503-ae4c-415a-b759-d630ae946251	697b6189758b5b5335e13e785295f70e6fc90ef2b4fdd3354b4377e6b7689d07	2026-07-05 17:03:30.27893+00	20260626200000_inscription_documents	\N	\N	2026-07-05 17:03:30.228086+00	1
30b52502-f33e-4b0c-9798-a4d123df12fd	6a88699d2194ceaf2f8cb9fcfcff494bb7da55092ef57c8d0a8d8d79559fb4d7	2026-07-05 17:03:29.362925+00	0_init	\N	\N	2026-07-05 17:03:29.090355+00	1
65daae41-07d3-4562-980f-c674ff864fc3	594ee270d7f175d41f35b541667bdbef82034b06d80541ba9f606acf4026af2b	2026-07-05 17:03:29.783858+00	20260624090000_user_schoolid_nullable_setnull	\N	\N	2026-07-05 17:03:29.770728+00	1
b47224e7-fefe-4654-82ba-ee03eef1860d	926da81d873dd434e391cecba6c03187fa0b7057e6cad4b1e37cfa4332133d57	2026-07-05 17:03:29.412446+00	20260621111138_add_rbac_roles	\N	\N	2026-07-05 17:03:29.366183+00	1
e5d48e2b-28e7-44d6-aa06-aaec6d9cdf76	9626b07386e4d9433ba750fcc9c6e439c04528a18c67ee0525f6587790ecf5ee	2026-07-05 17:03:29.446011+00	20260621113103_add_group	\N	\N	2026-07-05 17:03:29.415613+00	1
b46164a0-0eb6-4d8b-846f-33e861579419	b3b925e4fb4ea22df21d2f83edfddd3cf37c709c0625b39b5c6d78b94b74a1c3	2026-07-05 17:03:30.050838+00	20260625130000_tuition_and_frequency	\N	\N	2026-07-05 17:03:30.040728+00	1
54393da9-c380-4f48-9297-3a2c56e5daeb	c0cacbb91cdfcb7ecb92c7bd5ef7f79d1d77871124ece0c4a4e21797d3921867	2026-07-05 17:03:29.485784+00	20260622103918_add_user_school_membership	\N	\N	2026-07-05 17:03:29.449161+00	1
56d0812d-15d6-41ee-ac2b-a96bf08132e1	734a5e77a4174d31bba95297f7b34da5cd373fd0312206dfcc9a7fd6ebc12062	2026-07-05 17:03:29.801389+00	20260624100000_revert_multi_tenancy	\N	\N	2026-07-05 17:03:29.787339+00	1
1912cc05-7ad2-48f6-8990-60805cbbdb43	445660445524126b50c06ba6a7d3577c88095adf28a5a74f10dc27aa626e59ff	2026-07-05 17:03:29.519166+00	20260622121556_add_employee	\N	\N	2026-07-05 17:03:29.489271+00	1
be1f9819-10b8-4936-8355-d5fdfc927eaa	07ff36777985413e8620b7ae32d6007cce84fbec4f717a52ad329e6b12568952	2026-07-05 17:03:29.54257+00	20260622122735_flip_employee_user	\N	\N	2026-07-05 17:03:29.522437+00	1
d16b0512-fbc7-42ee-a47d-ce1fcfbb5da7	7066e5231d6f11a2ae8c0b2018078d3375385eabf37754ad4daacda82ad43d12	2026-07-05 17:03:29.566348+00	20260622145823_role_permissions_per_school	\N	\N	2026-07-05 17:03:29.545636+00	1
cd1b5f9c-6b53-484e-a906-87ee37e5d171	efda0489eb9c592f442f21822661124bb4171f1731a413ed9af3cc1db32297b9	2026-07-05 17:03:29.818356+00	20260624110000_academic_year_unique_label	\N	\N	2026-07-05 17:03:29.804743+00	1
ab6db26d-e54c-4e96-ba54-4e36e361bd06	0b20c8134c98901ecca9bb7e811a2f13140166b3ba416ae81a98a695caa6a657	2026-07-05 17:03:29.599616+00	20260623120000_enrollment_niveau_level_nullable_class	\N	\N	2026-07-05 17:03:29.569592+00	1
87789fa1-d1d8-4d54-895f-c16d0b2adb0c	0f991328d57a6b4a9309ca02b21bebbe6b182a446d49f7f9dc051e0fcfbee5e9	2026-07-05 17:03:29.67101+00	20260623130000_add_inscription_preinscription	\N	\N	2026-07-05 17:03:29.603299+00	1
7acf3ccd-e571-48f8-9926-8578a863a084	3ed4ed37cb2974cbcb0ae0565fbab4a75ea6544ad32f46eb720e297822f6b867	2026-07-05 17:03:29.689221+00	20260623140000_inscription_type_reinscription	\N	\N	2026-07-05 17:03:29.67414+00	1
e41b3fa1-2900-4cf8-b7eb-f3481ac0ffbc	03888133b9c7914880bf3bc3f6d64dcaf4fa94d8094504fc4d6832c0c73a2add	2026-07-05 17:03:29.858083+00	20260624120000_enrollment_objectives	\N	\N	2026-07-05 17:03:29.82211+00	1
d13ce53e-b934-43e7-95da-7f0ce793ccb5	dbba926a1856974e41dfa7e8fe3440ec909d468df7bc8e8bf5614e733d2573f8	2026-07-05 17:03:29.703712+00	20260623150000_level_next_level_and_flags	\N	\N	2026-07-05 17:03:29.692571+00	1
ace749a5-f711-44f4-ab14-e4c7cdec347b	f2f35de8ee81ac8c2415af119ebebafb53e6f62982ef311b1a1265514bc7c932	2026-07-05 17:03:29.733328+00	20260623160000_establishment_settings	\N	\N	2026-07-05 17:03:29.706796+00	1
a25a2e96-0dac-44d2-a601-303c454f7b94	06c3848418ce8f16eb42c643ccbcaf89258ea7ad9a99e9bead7a02efe83ac6d5	2026-07-05 17:03:30.063879+00	20260626120000_class_masar_title	\N	\N	2026-07-05 17:03:30.054475+00	1
9e7e1190-c881-4a28-acb5-a2a6838b51b0	17fac6bba0be90b9c1b7bbb6061b39a4ffb7fd8a8542ecf85c2a03dadf24e712	2026-07-05 17:03:29.767497+00	20260624090000_multi_tenancy	\N	\N	2026-07-05 17:03:29.736283+00	1
bcf60bba-56ec-485f-abcb-c327dad3ffee	913739795e07400d7672fa3bee65f7656a07ba1757c2fe6554a6322ec489c110	2026-07-05 17:03:29.885897+00	20260625090000_period_cycle	\N	\N	2026-07-05 17:03:29.861219+00	1
78edd3ab-091d-4f03-b965-a0fc6846e687	0afec178e1b0c9f81abdf1342eb05a102ec75824b9400515cc323d5f031bdafb	2026-07-05 17:03:29.922843+00	20260625100000_semester_template	\N	\N	2026-07-05 17:03:29.889217+00	1
ac103bad-8494-4e69-a092-1cd46b772b2b	93c6905559fab4e0228df8f9a04a50c6f34c119b21bfb9e3653c6daf170aaf94	2026-07-06 15:55:34.910856+00	20260706155534_preinscription_followup	\N	\N	2026-07-06 15:55:34.898759+00	1
b71f0dd6-3445-4904-9505-9623b863d00f	bc0a02ef1e6e3cc4c3e5b977feff6700c7385634fe09e0b9dfc4398ecc1ef1aa	2026-07-05 17:03:29.935441+00	20260625110000_level_evaluation_types	\N	\N	2026-07-05 17:03:29.926006+00	1
52fc8479-f2f1-4214-9ea2-458dcaaa17e7	50a37175f7fa635ef6896a7e13626876573fceeaa681a8bac161bb2e7b7ba308	2026-07-05 17:03:30.198935+00	20260626140000_inscription_billing_flow	\N	\N	2026-07-05 17:03:30.067431+00	1
37cc10e5-e755-4837-acf5-cf9e52125d97	dc044f02f26cc99488d7870b5e0291b0246eaf5852cf0f0e0214338bc86b9d02	2026-07-05 17:03:30.036772+00	20260625120000_finance_tarification	\N	\N	2026-07-05 17:03:29.938642+00	1
26f6829b-d541-4b67-be71-acbb971f34a5	43a9fa0ac64ba0c675c746d60f706e93b8b7f441b64bbaec2af9d954f91f43ab	2026-07-05 17:03:30.31918+00	20260626220000_rooms	\N	\N	2026-07-05 17:03:30.282274+00	1
30d13fe5-fbf2-4b5b-a3d0-c19d523e2205	865c3c9f89e69da1076a415b6ad89a47235049b6700846f2839e6995dfb230a8	2026-07-05 17:03:30.211522+00	20260626160000_student_archive	\N	\N	2026-07-05 17:03:30.202137+00	1
3222da55-5076-4c50-a77e-6da4c8ebbafa	9b7002ec42d747ac7b06b0050655811c9315dba1017e89de430a4dff65c51651	2026-07-05 17:03:30.225109+00	20260626180000_employee_class_archive	\N	\N	2026-07-05 17:03:30.214734+00	1
6abb0f5f-5ee8-4c7a-a8d4-885b521ed6ee	cb76bcead95cfba4f84fc1a8f3728f79c30d59c1e2c8e53eb62fb8dc6e4ffeac	2026-07-05 17:37:16.667784+00	20260705173716_prospects_and_standalone_parent	\N	\N	2026-07-05 17:37:16.601895+00	1
ba8273bf-38f4-4f88-851c-d9df80d20b79	a8c555e5adc92fa1760f65e3a8977c5c9b3d21817c57879dbaf6433b44706e7f	2026-07-05 17:03:30.331888+00	20260627120000_user_drop_name	\N	\N	2026-07-05 17:03:30.322296+00	1
b2ef2791-0645-44bb-b4b7-e55c98b5c2f3	94298239b1b8e79ed29125e1bfeb214e01eab81166e46d1da7b1f99e1a51a405	2026-07-05 17:03:30.396327+00	20260628120000_end_of_year	\N	\N	2026-07-05 17:03:30.334868+00	1
cc0a6859-da6f-4f1e-bce1-a256f955ee61	f005d0d4ee222208b2d396ae2f3f0ec3b753728733a788ec3a5c7ab8e4c2524a	2026-07-05 18:18:57.973828+00	20260705181857_admission_tests	\N	\N	2026-07-05 18:18:57.853367+00	1
e473bb75-b4dc-4035-83bd-c7c5b086577f	d184d44bd4a6d00ab89b5f8fd1042a73a2cc02f990f16eac653d74de564b4a01	2026-07-12 18:19:39.116215+00	20260712181939_add_student_guardians	\N	\N	2026-07-12 18:19:39.072414+00	1
7311a1fa-bbd5-4649-808b-de1911fed5e0	ff6514591cbb59486ca71636dea0ee57f076da1d6d0c8dfb3381f2be7d2f491f	2026-07-11 20:43:34.718449+00	20260711204334_expenses_module	\N	\N	2026-07-11 20:43:34.642602+00	1
5fd119e0-18d1-45eb-b91b-c7e34145333a	70b88c886ace0cb682962f96267bb7818d7ed0e8304226aa791526e127b3215d	2026-07-12 19:57:44.374093+00	20260712193000_add_inscription_guardian_relationship	\N	\N	2026-07-12 19:57:44.354789+00	1
abbcc3f8-adb4-4384-89fc-2dc66f5f7e7e	b70914d5e4f5549ca04a49482b55bf88d03a092a3bddd8e2664373aff89dd3cc	2026-07-17 12:22:01.885303+00	20260717120000_separate_level_tuition_from_levels	\N	\N	2026-07-17 12:22:01.749423+00	1
0fb5e9fa-ddca-4768-bd6a-d0a488197c6e	07160898fa3795b6fc939e604b7e614f4a702fc7bd963cb834d12dee188ea1cc	2026-07-17 12:37:53.707713+00	20260717130000_drop_level_admission_test_flag	\N	\N	2026-07-17 12:37:53.683203+00	1
7dcf6311-8f61-491d-984e-4c51d5d13043	0f16aaa296060e82a5911bd351758f6fb3d5b08e81ee4824a19f840f4ce0b5b4	2026-07-17 13:32:54.405111+00	20260717140000_drop_level_evaluation_types	\N	\N	2026-07-17 13:32:54.385926+00	1
2a893a39-ad5a-4d78-8a82-b276527da970	415127e6f5d236b51ddd0b5f93bf7361c4c1e2874a230df210ed8fb77489217b	2026-07-17 13:39:24.751173+00	20260717150000_drop_unused_skeleton_tables	\N	\N	2026-07-17 13:39:24.682674+00	1
b33e03b4-2d0c-4d3c-bc17-3cf9eaf5bebd	0a1ba927b70966f9a5017705bd600415b6507145efb4559c34842f992138b275	2026-07-17 14:01:25.477913+00	20260717160000_per_school_numbers_and_indexes	\N	\N	2026-07-17 14:01:25.354392+00	1
e10e962d-b72a-408c-bc4d-d5d281bc55f3	1d9675b9151a14b9309e5b196a320c3d4da02b38c9efafca008d55d8b3d85bea	2026-07-17 14:10:30.88663+00	20260717170000_money_to_decimal	\N	\N	2026-07-17 14:10:30.503471+00	1
c358887c-ad1f-404d-ae0e-151de95a4c89	c21183856496433a5d8b7df1052c39bce3cfa486b769e7f545c7428a8d753ce0	2026-07-17 14:11:59.116699+00	20260717180000_role_foreign_keys	\N	\N	2026-07-17 14:11:59.056687+00	1
77237aed-e001-440d-8ce8-bfa589faa90e	01b54e1b7d433f0c5f8673a25aea844d11257eff9127a9950769491b11b45877	2026-07-17 14:14:34.778792+00	20260717190000_enrollment_school_id	\N	\N	2026-07-17 14:14:34.722929+00	1
dfff4040-9455-4301-9b06-9f2361eca96b	b704082e637f36fea8a03ff551ccd5a29e8a7a7d200feec312979cb1326c3e51	2026-07-17 15:57:42.729095+00	20260717200000_periods_per_cycle	\N	\N	2026-07-17 15:57:42.630498+00	1
7fc7a532-3591-4085-9789-e72d00fed388	94b96054c565d35205f30cd1299eab79497a8c7b1b5b8dcd6c596768312d1cf8	2026-07-18 18:13:29.847407+00	20260718100000_academic_year_lifecycle	\N	\N	2026-07-18 18:13:29.79785+00	1
\.


--
-- Data for Name: academic_years; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.academic_years (id, "schoolId", label, "startDate", "endDate", "isCurrent", "createdAt", "updatedAt", status, "reopenedAt") FROM stdin;
cmr81yt090003dvb2qeqxcp2k	cmr81j0f800021333yo231pba	2026/2027	2026-09-01 00:00:00	2027-07-30 00:00:00	t	2026-07-05 17:16:06.105	2026-07-18 18:24:15.925	upcoming	\N
\.


--
-- Data for Name: bank_accounts; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.bank_accounts (id, "schoolId", banque, agence, rib, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: classes; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.classes (id, "schoolId", "levelId", "academicYearId", "siteId", section, "displayName", capacity, "createdAt", "updatedAt", "masarTitle", "archiveReason", "archivedAt", status) FROM stdin;
\.


--
-- Data for Name: discount_reasons; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.discount_reasons (id, "schoolId", name, "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: discounts; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.discounts (id, "schoolId", name, type, value, "reasonId", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: document_types; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.document_types (id, "schoolId", name, required, "order", "isActive", "createdAt", "updatedAt", category) FROM stdin;
cmri1yip10001vw5duwznb7z1	cmr81j0f800021333yo231pba	act de naissance	t	0	t	2026-07-12 17:13:34.501	2026-07-12 17:13:34.501	inscription
\.


--
-- Data for Name: employees; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.employees (id, "schoolId", "firstName", "lastName", email, phone, "jobTitle", type, "hireDate", "isActive", "createdAt", "updatedAt", "archiveReason", "archivedAt", status) FROM stdin;
\.


--
-- Data for Name: end_of_year_decisions; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.end_of_year_decisions (id, "schoolId", "studentId", "fromYearId", "toYearId", decision, motif, "inscriptionId", "decidedAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: enrollment_objectives; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.enrollment_objectives (id, "schoolId", "academicYearId", "levelId", "targetClasses", "targetAvgPerClass", "targetHeadcount", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: enrollments; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.enrollments (id, "studentId", "classId", "academicYearId", status, "createdAt", "updatedAt", "levelId", "schoolId") FROM stdin;
cmri9lf6l002k165jn0ondmkq	cmri9lf6c002g165jxyqxhsc5	\N	cmr81yt090003dvb2qeqxcp2k	active	2026-07-12 20:47:20.35	2026-07-12 20:47:20.35	cmr81j74100074x8fzk4gbnzb	cmr81j0f800021333yo231pba
cmri9r7he004c165jokcnzv3m	cmri9r7h80048165jc0z8o1mh	\N	cmr81yt090003dvb2qeqxcp2k	active	2026-07-12 20:51:50.306	2026-07-12 20:51:50.306	cmr81j74100074x8fzk4gbnzb	cmr81j0f800021333yo231pba
cmrpfxd6w004l8qqj43c6scic	cmrpfxd66004h8qqjyoi7e9ey	\N	cmr81yt090003dvb2qeqxcp2k	active	2026-07-17 21:18:58.568	2026-07-17 21:18:58.568	cmr81j74100074x8fzk4gbnzb	cmr81j0f800021333yo231pba
\.


--
-- Data for Name: expense_rubriques; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.expense_rubriques (id, "schoolId", category, name, "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: expenses; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.expenses (id, "schoolId", category, "rubriqueId", "rubriqueLabel", amount, "spentAt", method, reference, note, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: facture_lines; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.facture_lines (id, "factureId", "serviceId", label, amount, obligatoire) FROM stdin;
cmri9l4vd0024165jhf3dxif6	cmri9l4vd0022165jewelhqtk	cmr85fujn0001slwjsesnoafo	frais inscription	1200.00	t
cmri9l4vd0025165j75835egf	cmri9l4vd0022165jewelhqtk	\N	Scolarité — 1er mois (septembre 2026)	1300.00	t
cmri9l4vd0026165jg8h7njbz	cmri9l4vd0022165jewelhqtk	\N	Scolarité — dernier mois (juillet 2027)	1300.00	t
cmri9qrxu003y165jx2mznn00	cmri9qrxu003w165jtk1telio	cmr85fujn0001slwjsesnoafo	frais inscription	1200.00	t
cmri9qrxu003z165jzawxlz1z	cmri9qrxu003w165jtk1telio	\N	Scolarité — 1er mois (octobre 2026)	1300.00	t
cmri9qrxu0040165jo7hvzx4d	cmri9qrxu003w165jtk1telio	\N	Remise — bak sahbi	-300.00	f
cmrpfiuw100428qqjwif0edi5	cmrpfiuw000408qqj4juf2xbg	cmr85fujn0001slwjsesnoafo	frais inscription	1200.00	t
cmrpfiuw100438qqj3tawrysz	cmrpfiuw000408qqj4juf2xbg	\N	Scolarité — 1er mois (septembre 2026)	1300.00	t
cmrpfiuw100448qqjry28c4b8	cmrpfiuw000408qqj4juf2xbg	\N	Scolarité — dernier mois (juillet 2027)	1300.00	t
\.


--
-- Data for Name: factures; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.factures (id, "schoolId", "inscriptionId", number, "totalAmount", "paidAmount", status, "signedAt", "createdAt", "updatedAt") FROM stdin;
cmri9l4vd0022165jewelhqtk	cmr81j0f800021333yo231pba	cmri9jzba001v165jgg8b39lb	FAC-2026-0001	3800.00	3800.00	signed	2026-07-12 20:47:20.322	2026-07-12 20:47:06.985	2026-07-12 20:47:20.323
cmri9qrxu003w165jtk1telio	cmr81j0f800021333yo231pba	cmri9pys4003o165j9n9rtzr0	FAC-2026-0002	2200.00	2200.00	signed	2026-07-12 20:51:50.291	2026-07-12 20:51:30.162	2026-07-12 20:51:50.292
cmrpfiuw000408qqj4juf2xbg	cmr81j0f800021333yo231pba	cmrpf9bth003r8qqjrk98c0v6	FAC-2026-0003	3800.00	3800.00	signed	2026-07-17 21:18:58.491	2026-07-17 21:07:41.665	2026-07-17 21:18:58.492
\.


--
-- Data for Name: grille_tarifs; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.grille_tarifs (id, "schoolId", "serviceId", "levelId", price, obligatoire, "createdAt", "updatedAt") FROM stdin;
cmr85fujv0003slwjide0z3ro	cmr81j0f800021333yo231pba	cmr85fujn0001slwjsesnoafo	cmr81j74100074x8fzk4gbnzb	1200.00	t	2026-07-05 18:53:20.107	2026-07-05 18:53:20.107
\.


--
-- Data for Name: groups; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.groups (id, name, code, address, phone, email, logo, "createdAt", "updatedAt") FROM stdin;
cmr81j0ek000013338yoavw93	Demo Groupe Scolaire	BOOT	\N	\N	\N	\N	2026-07-05 17:03:49.196	2026-07-05 17:03:49.196
\.


--
-- Data for Name: inscription_documents; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.inscription_documents (id, "inscriptionId", "documentTypeId", "objectKey", "fileName", "contentType", size, "uploadedAt") FROM stdin;
\.


--
-- Data for Name: inscription_services; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.inscription_services (id, "inscriptionId", "serviceId", obligatoire, "createdAt") FROM stdin;
cmri9jzba001x165jypwhzn1z	cmri9jzba001v165jgg8b39lb	cmr85fujn0001slwjsesnoafo	t	2026-07-12 20:46:13.126
cmri9pys4003q165j78j78y4v	cmri9pys4003o165j9n9rtzr0	cmr85fujn0001slwjsesnoafo	t	2026-07-12 20:50:52.372
cmrpf9bth003t8qqjn5ni4w0o	cmrpf9bth003r8qqjrk98c0v6	cmr85fujn0001slwjsesnoafo	t	2026-07-17 21:00:17.045
\.


--
-- Data for Name: inscriptions; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.inscriptions (id, "schoolId", "academicYearId", "levelId", "firstName", "lastName", "dateOfBirth", gender, "masarCode", "contactName", "contactPhone", "contactEmail", notes, status, "preinscriptionId", "studentId", "enrollmentId", "createdAt", "updatedAt", type, address, "birthPlace", "entryDate", "firstNameAr", "frenchLanguage", "inscriptionDate", "lastNameAr", matricule, "previousSchool", "prospectId", "admissionResult", "directionDecision", "discountNote", "discountReason", "discountType", "discountValue", "rejectionReason", "guardianRelationship") FROM stdin;
cmri9jzba001v165jgg8b39lb	cmr81j0f800021333yo231pba	cmr81yt090003dvb2qeqxcp2k	cmr81j74100074x8fzk4gbnzb	amine	assouli	2024-01-12 00:00:00	M	123456AZER	mohamed assouli	0987654321	moh@gmail.com		completed	\N	cmri9lf6c002g165jxyqxhsc5	cmri9lf6l002k165jn0ondmkq	2026-07-12 20:46:13.126	2026-07-12 20:47:20.354	new	sbata	casa	2026-09-01 00:00:00		f	2026-07-12 00:00:00		MAT-2026-0001	zohor	cmri9in3x001t165jk1qmb5be	admis	\N	\N	\N	\N	\N	\N	pere
cmri9pys4003o165j9n9rtzr0	cmr81j0f800021333yo231pba	cmr81yt090003dvb2qeqxcp2k	cmr81j74100074x8fzk4gbnzb	salma	assouli	2024-01-13 00:00:00	F	123ZERTYU	mohamed assouli	0987654321	\N		completed	\N	cmri9r7h80048165jc0z8o1mh	cmri9r7he004c165jokcnzv3m	2026-07-12 20:50:52.372	2026-07-12 20:51:50.308	new	sbata	casa	2026-10-13 00:00:00		f	2026-07-12 00:00:00		MAT-2026-0002	zaydon	cmri9in3x001t165jk1qmb5be	\N	\N	\N	bak sahbi	fixed	300	\N	pere
cmrpf9bth003r8qqjrk98c0v6	cmr81j0f800021333yo231pba	cmr81yt090003dvb2qeqxcp2k	cmr81j74100074x8fzk4gbnzb	yassine	bengzol	2024-01-02 00:00:00	M	AZ12345	ayoub flan	12345671234	ayoub@gmail.com		completed	\N	cmrpfxd66004h8qqjyoi7e9ey	cmrpfxd6w004l8qqj43c6scic	2026-07-17 21:00:17.045	2026-07-17 21:18:58.58	new	mdiona	casa	2026-09-01 00:00:00		f	2026-07-17 00:00:00		MAT-2026-0003	ibn zaidon	cmrpdnf2m00018qqjmmq8vkbw	admis	\N	\N	\N	\N	\N	\N	pere
\.


--
-- Data for Name: level_tuitions; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.level_tuitions (id, "schoolId", "levelId", amount, "createdAt", "updatedAt") FROM stdin;
lt_5c91aa7dcf03474b9a2c1f2c	cmr81j0f800021333yo231pba	cmr81j74100094x8fvwafxfkn	1400.00	2026-07-17 12:22:01.749	2026-07-17 12:22:01.749
lt_b1363cfbf34452059c972fcc	cmr81j0f800021333yo231pba	cmr81j74100084x8fmfmyc145	1400.00	2026-07-17 12:22:01.749	2026-07-17 12:22:01.749
lt_7678651f90085d99c7ee23a4	cmr81j0fi000413330otuwqay	cmr81j74100094x8fvwafxfkn	1400.00	2026-07-17 12:22:01.749	2026-07-17 12:22:01.749
lt_b55bed5812e43450e3a98536	cmr81j0fi000413330otuwqay	cmr81j74100084x8fmfmyc145	1400.00	2026-07-17 12:22:01.749	2026-07-17 12:22:01.749
lt_e5f2fb620ef09d98d439dd7f	cmr81j0fi000413330otuwqay	cmr81j74100074x8fzk4gbnzb	1300.00	2026-07-17 12:22:01.749	2026-07-17 12:22:01.749
lt_48af4d8351569b98d7be9816	cmr81j0f800021333yo231pba	cmr81j74100074x8fzk4gbnzb	1300.00	2026-07-17 12:22:01.749	2026-07-17 14:11:00.249
\.


--
-- Data for Name: levels; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.levels (id, cycle, "labelFr", "labelAr", "labelMassar", "order", "createdAt", "updatedAt", code, "isActive", "nextLevelId") FROM stdin;
cmr81j74100094x8fvwafxfkn	Primaire	CE2	\N	\N	3	2026-07-05 17:03:57.889	2026-07-12 19:39:46.429	\N	t	\N
cmrqpv9ln000pokutdbgu4hlw	Préscolaire	PS	\N	\N	3	2026-07-18 18:45:02.939	2026-07-18 18:46:23.272	\N	t	cmrqpvmxy000rokutkj3u7hnq
cmrqpvmxy000rokutkj3u7hnq	Préscolaire	MS	\N	\N	4	2026-07-18 18:45:20.229	2026-07-18 18:46:28.619	\N	t	cmrqpvvwq000tokutc9vxhxcm
cmrqpvvwq000tokutc9vxhxcm	Préscolaire	GS	\N	\N	5	2026-07-18 18:45:31.85	2026-07-18 18:46:39.379	\N	t	cmr81j74100074x8fzk4gbnzb
cmr81j74100074x8fzk4gbnzb	Primaire	CP	\N	\N	1	2026-07-05 17:03:57.889	2026-07-18 18:46:46.615	\N	t	cmr81j74100084x8fmfmyc145
cmr81j74100084x8fmfmyc145	Primaire	CE1	\N	\N	2	2026-07-05 17:03:57.889	2026-07-18 18:46:50.123	\N	t	cmr81j74100094x8fvwafxfkn
\.


--
-- Data for Name: parents; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.parents (id, "userId", "createdAt", "updatedAt", address, email, "firstName", "lastName", phone, "schoolId") FROM stdin;
cmri9lf64002e165jthxdwqxd	\N	2026-07-12 20:47:20.333	2026-07-12 20:47:20.333	sbata	moh@gmail.com	mohamed	assouli	0987654321	cmr81j0f800021333yo231pba
cmri9mtry002n165jivswlwge	\N	2026-07-12 20:48:25.918	2026-07-12 20:48:25.918	sbata	im@gmail.com	imane	motarqi	0987654321	cmr81j0f800021333yo231pba
cmrpfxd5o004f8qqjcgvt3b14	\N	2026-07-17 21:18:58.524	2026-07-17 21:18:58.524	sbata	ayoub@gmail.com	ayoub	flan	12345671234	cmr81j0f800021333yo231pba
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.payments (id, "factureId", amount, method, reference, "paidAt", note, "createdAt") FROM stdin;
cmri9ldyl0029165jztuff4wk	cmri9l4vd0022165jewelhqtk	3800.00	cash	\N	2026-07-12 20:47:18.764	\N	2026-07-12 20:47:18.765
cmri9r1ma0043165j3ybkkoq9	cmri9qrxu003w165jtk1telio	2200.00	cash	\N	2026-07-12 20:51:42.705	\N	2026-07-12 20:51:42.706
cmrpfl4mq00478qqjy7nzaqtm	cmrpfiuw000408qqj4juf2xbg	1000.00	cash	\N	2026-07-17 21:09:27.601	\N	2026-07-17 21:09:27.603
cmrpfxbyg004a8qqj893dc20d	cmrpfiuw000408qqj4juf2xbg	2800.00	cash	\N	2026-07-17 21:18:56.967	\N	2026-07-17 21:18:56.969
\.


--
-- Data for Name: period_template_slots; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.period_template_slots (id, "templateId", "order", "startDay", "startMonth", "endDay", "endMonth") FROM stdin;
cmrp4gs4x000vb20zfudu3810	cmrp4gs2h0001b20zak2lucfd	1	1	9	31	1
cmrp4gs4x000wb20za15zp4ul	cmrp4gs2h0001b20zak2lucfd	2	1	2	30	6
cmrqq0419001lokutixwzfdvq	cmrqpxx87000vokut521uujeh	1	1	9	31	1
cmrqq0419001mokutcv7dak3n	cmrqpxx87000vokut521uujeh	2	1	2	30	4
cmrqq0419001nokutw21xs4nd	cmrqpxx87000vokut521uujeh	3	1	4	30	6
\.


--
-- Data for Name: period_templates; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.period_templates (id, "schoolId", cycle, type, "createdAt", "updatedAt") FROM stdin;
cmrp4gs2h0001b20zak2lucfd	cmr81j0f800021333yo231pba	Primaire	Semestre	2026-07-17 15:58:08.921	2026-07-17 15:58:09.007
cmrqpxx87000vokut521uujeh	cmr81j0f800021333yo231pba	Préscolaire	Trimestre	2026-07-18 18:47:06.872	2026-07-18 18:48:48.998
\.


--
-- Data for Name: periods; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.periods (id, "academicYearId", type, label, "startDate", "endDate", "order", "createdAt", "updatedAt", cycle) FROM stdin;
cmrp4gs3y000hb20ztr7fq5bi	cmr81yt090003dvb2qeqxcp2k	Semestre	Semestre 1	2026-09-01 00:00:00	2027-01-31 00:00:00	1	2026-07-17 15:58:08.974	2026-07-18 18:49:45.44	Primaire
cmrp4gs40000jb20zdiqrt0yj	cmr81yt090003dvb2qeqxcp2k	Semestre	Semestre 2	2027-02-01 00:00:00	2027-06-30 00:00:00	2	2026-07-17 15:58:08.977	2026-07-18 18:49:45.45	Primaire
cmrqpxy2t0017okutjh7i7scc	cmr81yt090003dvb2qeqxcp2k	Trimestre	Trimestre 1	2026-09-01 00:00:00	2027-01-31 00:00:00	1	2026-07-18 18:47:07.973	2026-07-18 18:49:45.456	Préscolaire
cmrqpxy2y0019okuth2zuurvg	cmr81yt090003dvb2qeqxcp2k	Trimestre	Trimestre 2	2027-02-01 00:00:00	2027-04-30 00:00:00	2	2026-07-18 18:47:07.978	2026-07-18 18:49:45.461	Préscolaire
cmrqq042s001zokutnwz22530	cmr81yt090003dvb2qeqxcp2k	Trimestre	Trimestre 3	2027-04-01 00:00:00	2027-06-30 00:00:00	3	2026-07-18 18:48:49.06	2026-07-18 18:49:45.465	Préscolaire
\.


--
-- Data for Name: preinscriptions; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.preinscriptions (id, "schoolId", "academicYearId", "levelId", "firstName", "lastName", "contactName", "contactPhone", "contactEmail", notes, status, "createdAt", "updatedAt", "appointmentAt", "followupNote", "lastContactedAt", "lostReason") FROM stdin;
\.


--
-- Data for Name: prospects; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.prospects (id, "schoolId", "firstName", "lastName", phone, email, address, source, "sourceDetail", "parentId", "createdAt", "updatedAt") FROM stdin;
cmri9in3x001t165jk1qmb5be	cmr81j0f800021333yo231pba	mohamed	assouli	0987654321	moh@gmail.com	sbata	ig	\N	cmri9lf64002e165jthxdwqxd	2026-07-12 20:45:10.653	2026-07-12 20:47:20.337
cmrpdnf2m00018qqjmmq8vkbw	cmr81j0f800021333yo231pba	ayoub	flan	12345671234	ayoub@gmail.com	sbata	fb	\N	cmrpfxd5o004f8qqjcgvt3b14	2026-07-17 20:15:15.214	2026-07-17 21:18:58.533
\.


--
-- Data for Name: receipts; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.receipts (id, "schoolId", "factureId", number, amount, "issuedAt", "createdAt") FROM stdin;
cmri9lf60002c165jty2oanyi	cmr81j0f800021333yo231pba	cmri9l4vd0022165jewelhqtk	REC-2026-0001	3800.00	2026-07-12 20:47:20.329	2026-07-12 20:47:20.329
cmri9r7h50046165ja24fbsas	cmr81j0f800021333yo231pba	cmri9qrxu003w165jtk1telio	REC-2026-0002	2200.00	2026-07-12 20:51:50.297	2026-07-12 20:51:50.297
cmrpfxd4y004d8qqjzn8m2nuu	cmr81j0f800021333yo231pba	cmrpfiuw000408qqj4juf2xbg	REC-2026-0003	3800.00	2026-07-17 21:18:58.499	2026-07-17 21:18:58.499
\.


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.role_permissions (id, "roleId", permission, "createdAt", "schoolId") FROM stdin;
cmr81tv2s00071ko508p79y2g	cmr81izzx0000y3a33eixwh2k	*	2026-07-05 17:12:15.509	cmr81j0f800021333yo231pba
cmr81tv2y00081ko52ihvhjdh	cmr81j0040001y3a3g1fqxrx0	user:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y00091ko5hkn11lfu	cmr81j0040001y3a3g1fqxrx0	user:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000a1ko5e256yne0	cmr81j0040001y3a3g1fqxrx0	employee:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000b1ko5qtpdbmf9	cmr81j0040001y3a3g1fqxrx0	employee:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000c1ko5tjsiv7z7	cmr81j0040001y3a3g1fqxrx0	employee:delete	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000d1ko57kyngdx2	cmr81j0040001y3a3g1fqxrx0	group:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000e1ko5xo4j0wzb	cmr81j0040001y3a3g1fqxrx0	school:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000f1ko5w69l201u	cmr81j0040001y3a3g1fqxrx0	school:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000g1ko5c20gucel	cmr81j0040001y3a3g1fqxrx0	site:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000h1ko58et3pabk	cmr81j0040001y3a3g1fqxrx0	site:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2y000i1ko5yp83i0cc	cmr81j0040001y3a3g1fqxrx0	room:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000j1ko54peyhonk	cmr81j0040001y3a3g1fqxrx0	room:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000k1ko5xmxzf14r	cmr81j0040001y3a3g1fqxrx0	bankAccount:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000l1ko577kwqsph	cmr81j0040001y3a3g1fqxrx0	bankAccount:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000m1ko5xdbqalk9	cmr81j0040001y3a3g1fqxrx0	level:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000n1ko5vrnu9gct	cmr81j0040001y3a3g1fqxrx0	level:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000o1ko57vf6t89w	cmr81j0040001y3a3g1fqxrx0	academicYear:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000p1ko5boheghgz	cmr81j0040001y3a3g1fqxrx0	academicYear:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000q1ko5h4f34poa	cmr81j0040001y3a3g1fqxrx0	student:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000r1ko5gx3j1yyr	cmr81j0040001y3a3g1fqxrx0	student:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000s1ko52l33g539	cmr81j0040001y3a3g1fqxrx0	student:delete	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000t1ko55imeoxfe	cmr81j0040001y3a3g1fqxrx0	class:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000u1ko5jcw2oxtt	cmr81j0040001y3a3g1fqxrx0	class:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000v1ko57qvcqof8	cmr81j0040001y3a3g1fqxrx0	class:delete	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000w1ko57vpz1qc0	cmr81j0040001y3a3g1fqxrx0	preinscription:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000x1ko5e4dz8nds	cmr81j0040001y3a3g1fqxrx0	preinscription:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000y1ko5gpqkq1dx	cmr81j0040001y3a3g1fqxrx0	enrollment:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z000z1ko54hogoc47	cmr81j0040001y3a3g1fqxrx0	enrollment:write	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z00101ko5e2lsw2ie	cmr81j0040001y3a3g1fqxrx0	enrollment:delete	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z00111ko5pxyoj970	cmr81j0040001y3a3g1fqxrx0	evaluation:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv2z00121ko5uskm6wpp	cmr81j0040001y3a3g1fqxrx0	report:read	2026-07-05 17:12:15.515	cmr81j0f800021333yo231pba
cmr81tv3700131ko56d1d5nbv	cmr81j0070002y3a31ccwv42a	school:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3700141ko50krya9y5	cmr81j0070002y3a31ccwv42a	site:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3700151ko5uxlc8qt5	cmr81j0070002y3a31ccwv42a	level:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3700161ko5fcmr75q1	cmr81j0070002y3a31ccwv42a	academicYear:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3700171ko5dqnwc04s	cmr81j0070002y3a31ccwv42a	student:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3700181ko58k37bom6	cmr81j0070002y3a31ccwv42a	class:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3700191ko5euave9xs	cmr81j0070002y3a31ccwv42a	evaluation:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv37001a1ko5g3w90hmq	cmr81j0070002y3a31ccwv42a	evaluation:write	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv37001b1ko5op2udf4g	cmr81j0070002y3a31ccwv42a	attendance:read	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv37001c1ko5togilalr	cmr81j0070002y3a31ccwv42a	attendance:write	2026-07-05 17:12:15.523	cmr81j0f800021333yo231pba
cmr81tv3d001d1ko5ov7pb9v5	cmr81j00b0003y3a3ye4dhiti	student:read	2026-07-05 17:12:15.529	cmr81j0f800021333yo231pba
cmr81tv3d001e1ko5pu63tjmu	cmr81j00b0003y3a3ye4dhiti	class:read	2026-07-05 17:12:15.529	cmr81j0f800021333yo231pba
cmr81tv3d001f1ko5b5bexuny	cmr81j00b0003y3a3ye4dhiti	attendance:read	2026-07-05 17:12:15.529	cmr81j0f800021333yo231pba
cmr81tv3d001g1ko523pl17m2	cmr81j00b0003y3a3ye4dhiti	attendance:write	2026-07-05 17:12:15.529	cmr81j0f800021333yo231pba
cmr81tv3h001h1ko5cc56qrcs	cmr81j00e0004y3a3e20tv8vj	student:read	2026-07-05 17:12:15.533	cmr81j0f800021333yo231pba
cmr81tv3h001i1ko5bpojcb1m	cmr81j00e0004y3a3e20tv8vj	finance:read	2026-07-05 17:12:15.533	cmr81j0f800021333yo231pba
cmr81tv3h001j1ko5xx8iqz3z	cmr81j00e0004y3a3e20tv8vj	finance:write	2026-07-05 17:12:15.533	cmr81j0f800021333yo231pba
cmr81tv3h001k1ko5wh5rg48i	cmr81j00e0004y3a3e20tv8vj	report:read	2026-07-05 17:12:15.533	cmr81j0f800021333yo231pba
cmr81tv3l001l1ko5ecmot74g	cmr81j00h0005y3a3utpg64qe	student:read	2026-07-05 17:12:15.538	cmr81j0f800021333yo231pba
cmr81tv3l001m1ko56hrw3wqf	cmr81j00h0005y3a3utpg64qe	transport:read	2026-07-05 17:12:15.538	cmr81j0f800021333yo231pba
cmr81tv3l001n1ko5p5bvv099	cmr81j00h0005y3a3utpg64qe	transport:write	2026-07-05 17:12:15.538	cmr81j0f800021333yo231pba
cmr81tv3p001o1ko5dgq92f3p	cmr81j00k0006y3a3999e4x1p	self:read	2026-07-05 17:12:15.542	cmr81j0f800021333yo231pba
cmr81tv3t001p1ko5i2eqznr3	cmr81izzx0000y3a33eixwh2k	*	2026-07-05 17:12:15.546	cmr81j0fi000413330otuwqay
cmr81tv3y001q1ko5p1bcypwy	cmr81j0040001y3a3g1fqxrx0	user:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001r1ko5nue6aupn	cmr81j0040001y3a3g1fqxrx0	user:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001s1ko57oqw16fm	cmr81j0040001y3a3g1fqxrx0	employee:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001t1ko535cbu79x	cmr81j0040001y3a3g1fqxrx0	employee:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001u1ko5uylvbg8p	cmr81j0040001y3a3g1fqxrx0	employee:delete	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001v1ko5n96hqnp3	cmr81j0040001y3a3g1fqxrx0	group:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001w1ko5pi30p7y6	cmr81j0040001y3a3g1fqxrx0	school:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001x1ko5q7kql3f4	cmr81j0040001y3a3g1fqxrx0	school:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001y1ko5inzw3dp5	cmr81j0040001y3a3g1fqxrx0	site:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y001z1ko5h8kdbvpy	cmr81j0040001y3a3g1fqxrx0	site:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y00201ko5rozpoxhv	cmr81j0040001y3a3g1fqxrx0	room:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y00211ko521037yug	cmr81j0040001y3a3g1fqxrx0	room:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y00221ko57t5w4kk2	cmr81j0040001y3a3g1fqxrx0	bankAccount:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y00231ko55gmfk3ia	cmr81j0040001y3a3g1fqxrx0	bankAccount:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3y00241ko5bw4j7gif	cmr81j0040001y3a3g1fqxrx0	level:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z00251ko5k4tgp4te	cmr81j0040001y3a3g1fqxrx0	level:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z00261ko5b18nw1yi	cmr81j0040001y3a3g1fqxrx0	academicYear:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z00271ko5igw3mhyt	cmr81j0040001y3a3g1fqxrx0	academicYear:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z00281ko5qvklzudq	cmr81j0040001y3a3g1fqxrx0	student:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z00291ko50lwi95mk	cmr81j0040001y3a3g1fqxrx0	student:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002a1ko5f49ouh8p	cmr81j0040001y3a3g1fqxrx0	student:delete	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002b1ko5u0ygjgd3	cmr81j0040001y3a3g1fqxrx0	class:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002c1ko5ozzoujlh	cmr81j0040001y3a3g1fqxrx0	class:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002d1ko5u57v7rjs	cmr81j0040001y3a3g1fqxrx0	class:delete	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002e1ko5ejjie4cf	cmr81j0040001y3a3g1fqxrx0	preinscription:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002f1ko55gpwhfa5	cmr81j0040001y3a3g1fqxrx0	preinscription:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002g1ko5zea37jqz	cmr81j0040001y3a3g1fqxrx0	enrollment:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002h1ko5jtvkr42p	cmr81j0040001y3a3g1fqxrx0	enrollment:write	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002i1ko5myyzx6ng	cmr81j0040001y3a3g1fqxrx0	enrollment:delete	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002j1ko59hyznb2c	cmr81j0040001y3a3g1fqxrx0	evaluation:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv3z002k1ko580fumzrt	cmr81j0040001y3a3g1fqxrx0	report:read	2026-07-05 17:12:15.551	cmr81j0fi000413330otuwqay
cmr81tv47002l1ko5ot9c5p5s	cmr81j0070002y3a31ccwv42a	school:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002m1ko54nn26t0y	cmr81j0070002y3a31ccwv42a	site:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002n1ko5h1hh15b2	cmr81j0070002y3a31ccwv42a	level:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002o1ko5u9e4vufr	cmr81j0070002y3a31ccwv42a	academicYear:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002p1ko5m7cz0wzn	cmr81j0070002y3a31ccwv42a	student:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002q1ko5244a5n8f	cmr81j0070002y3a31ccwv42a	class:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002r1ko55f7lrtz6	cmr81j0070002y3a31ccwv42a	evaluation:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002s1ko5mneulzfp	cmr81j0070002y3a31ccwv42a	evaluation:write	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002t1ko5kl2ve8a8	cmr81j0070002y3a31ccwv42a	attendance:read	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv47002u1ko5zg16oq4v	cmr81j0070002y3a31ccwv42a	attendance:write	2026-07-05 17:12:15.559	cmr81j0fi000413330otuwqay
cmr81tv4d002v1ko5oz4aqxby	cmr81j00b0003y3a3ye4dhiti	student:read	2026-07-05 17:12:15.565	cmr81j0fi000413330otuwqay
cmr81tv4d002w1ko55bzqitlc	cmr81j00b0003y3a3ye4dhiti	class:read	2026-07-05 17:12:15.565	cmr81j0fi000413330otuwqay
cmr81tv4d002x1ko5ap76wre1	cmr81j00b0003y3a3ye4dhiti	attendance:read	2026-07-05 17:12:15.565	cmr81j0fi000413330otuwqay
cmr81tv4d002y1ko5bo6bfcki	cmr81j00b0003y3a3ye4dhiti	attendance:write	2026-07-05 17:12:15.565	cmr81j0fi000413330otuwqay
cmr81tv4i002z1ko5ug38gmgr	cmr81j00e0004y3a3e20tv8vj	student:read	2026-07-05 17:12:15.571	cmr81j0fi000413330otuwqay
cmr81tv4i00301ko59e2fv1nq	cmr81j00e0004y3a3e20tv8vj	finance:read	2026-07-05 17:12:15.571	cmr81j0fi000413330otuwqay
cmr81tv4i00311ko5zvn1hcx2	cmr81j00e0004y3a3e20tv8vj	finance:write	2026-07-05 17:12:15.571	cmr81j0fi000413330otuwqay
cmr81tv4i00321ko5pn3l8sb7	cmr81j00e0004y3a3e20tv8vj	report:read	2026-07-05 17:12:15.571	cmr81j0fi000413330otuwqay
cmr81tv4n00331ko5gcl8s67z	cmr81j00h0005y3a3utpg64qe	student:read	2026-07-05 17:12:15.575	cmr81j0fi000413330otuwqay
cmr81tv4n00341ko5fxzfttlj	cmr81j00h0005y3a3utpg64qe	transport:read	2026-07-05 17:12:15.575	cmr81j0fi000413330otuwqay
cmr81tv4n00351ko52shpsk2l	cmr81j00h0005y3a3utpg64qe	transport:write	2026-07-05 17:12:15.575	cmr81j0fi000413330otuwqay
cmr81tv4r00361ko5qyz1wogv	cmr81j00k0006y3a3999e4x1p	self:read	2026-07-05 17:12:15.579	cmr81j0fi000413330otuwqay
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.roles (id, name, label, "isSystem", "createdAt", "updatedAt") FROM stdin;
cmr81izzx0000y3a33eixwh2k	admin	Administrator	t	2026-07-05 17:03:48.669	2026-07-18 18:43:15.394
cmr81j0040001y3a3g1fqxrx0	direction	Direction	t	2026-07-05 17:03:48.676	2026-07-18 18:43:15.404
cmr81j0070002y3a31ccwv42a	teacher	Teacher	t	2026-07-05 17:03:48.68	2026-07-18 18:43:15.409
cmr81j00b0003y3a3ye4dhiti	encadrant	Encadrant	t	2026-07-05 17:03:48.683	2026-07-18 18:43:15.413
cmr81j00e0004y3a3e20tv8vj	accountant	Accountant	t	2026-07-05 17:03:48.687	2026-07-18 18:43:15.417
cmr81j00h0005y3a3utpg64qe	transport	Transport	t	2026-07-05 17:03:48.69	2026-07-18 18:43:15.421
cmr81j00k0006y3a3999e4x1p	parent	Parent	t	2026-07-05 17:03:48.692	2026-07-18 18:43:15.425
\.


--
-- Data for Name: rooms; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.rooms (id, "schoolId", "siteId", name, code, capacity, type, "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: schools; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.schools (id, name, address, phone, email, logo, "createdAt", "updatedAt", "groupId", "nAutorisation", ville) FROM stdin;
cmr81j0f800021333yo231pba	Demo École Centre	\N	\N	\N	\N	2026-07-05 17:03:49.22	2026-07-05 17:03:49.22	cmr81j0ek000013338yoavw93	\N	\N
cmr81j0fi000413330otuwqay	Demo École Nord	\N	\N	\N	\N	2026-07-05 17:03:49.23	2026-07-05 17:03:49.23	cmr81j0ek000013338yoavw93	\N	\N
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.services (id, "schoolId", name, description, "isActive", "createdAt", "updatedAt", frequency) FROM stdin;
cmr85fujn0001slwjsesnoafo	cmr81j0f800021333yo231pba	frais inscription	\N	t	2026-07-05 18:53:20.098	2026-07-05 18:53:20.098	annuel
\.


--
-- Data for Name: sites; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.sites (id, "schoolId", name, address, "createdAt", "updatedAt", description, email, gsm, "isActive") FROM stdin;
\.


--
-- Data for Name: student_exit_documents; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.student_exit_documents (id, "decisionId", "documentTypeId", "handedOver", "objectKey", "fileName", "handedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: student_guardians; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.student_guardians (id, "studentId", "parentId", relationship, "isPrimary", "createdAt", "updatedAt") FROM stdin;
cmri9r7ha004a165j4kpzi8ym	cmri9r7h80048165jc0z8o1mh	cmri9lf64002e165jthxdwqxd	pere	t	2026-07-12 20:51:50.303	2026-07-12 20:51:50.303
cmri9mts3002p165jx347c80y	cmri9lf6c002g165jxyqxhsc5	cmri9mtry002n165jivswlwge	mere	f	2026-07-12 20:48:25.923	2026-07-12 21:02:06.15
cmri9lf6f002i165jhp3n3k91	cmri9lf6c002g165jxyqxhsc5	cmri9lf64002e165jthxdwqxd	pere	t	2026-07-12 20:47:20.344	2026-07-12 21:02:06.152
cmrpfxd6e004j8qqjvrfg58kz	cmrpfxd66004h8qqjyoi7e9ey	cmrpfxd5o004f8qqjcgvt3b14	pere	t	2026-07-17 21:18:58.549	2026-07-17 21:18:58.549
\.


--
-- Data for Name: students; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.students (id, "schoolId", "parentId", "firstName", "lastName", "dateOfBirth", "masarCode", gender, photo, "createdAt", "updatedAt", "archiveReason", "archivedAt", status) FROM stdin;
cmri9r7h80048165jc0z8o1mh	cmr81j0f800021333yo231pba	cmri9lf64002e165jthxdwqxd	salma	assouli	2024-01-13 00:00:00	123ZERTYU	F	\N	2026-07-12 20:51:50.3	2026-07-12 20:51:50.3	\N	\N	active
cmri9lf6c002g165jxyqxhsc5	cmr81j0f800021333yo231pba	cmri9lf64002e165jthxdwqxd	amine	assouli	2024-01-12 00:00:00	123456AZER	M	\N	2026-07-12 20:47:20.34	2026-07-12 21:02:06.159	\N	\N	active
cmrpfxd66004h8qqjyoi7e9ey	cmr81j0f800021333yo231pba	cmrpfxd5o004f8qqjcgvt3b14	yassine	bengzol	2024-01-02 00:00:00	AZ12345	M	\N	2026-07-17 21:18:58.542	2026-07-17 21:18:58.542	\N	\N	active
\.


--
-- Data for Name: test_answers; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.test_answers (id, "attemptId", "questionId", "selectedOptionIds", "awardedPoints", "createdAt") FROM stdin;
cmrpf9x4j003x8qqjfd13gq4g	cmrpf9bv5003v8qqjfaqeym1n	cmr85uxk10013iestk6di309h	{cmr85uxk10014iestlewzzyjo}	1	2026-07-17 21:00:44.656
\.


--
-- Data for Name: test_attempts; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.test_attempts (id, "inscriptionId", "templateId", token, status, score, "maxScore", "scorePercent", "submittedAt", "createdAt", "updatedAt") FROM stdin;
cmri9jzca001z165j3o25zt16	cmri9jzba001v165jgg8b39lb	cmr85uxk10012iestqgac3712	oCRmhyOE-SgbdVPpKrrvFQSQO-cS8t9J	pending	\N	\N	\N	\N	2026-07-12 20:46:13.162	2026-07-12 20:46:13.162
cmri9pysu003s165jk9oa1o65	cmri9pys4003o165j9n9rtzr0	cmr85uxk10012iestqgac3712	CWL2_3kt1aGfVu3NDgJ3S80Oz7Rlomt3	pending	\N	\N	\N	\N	2026-07-12 20:50:52.398	2026-07-12 20:50:52.398
cmrpf9bv5003v8qqjfaqeym1n	cmrpf9bth003r8qqjrk98c0v6	cmr85uxk10012iestqgac3712	GPnjVnC1G-zBONOvQvNpoV1ZHqQEVWo_	submitted	1	1	100	2026-07-17 21:00:44.665	2026-07-17 21:00:17.105	2026-07-17 21:00:44.666
\.


--
-- Data for Name: test_options; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.test_options (id, "questionId", text, "isCorrect", "order") FROM stdin;
cmr85uxk10014iestlewzzyjo	cmr85uxk10013iestk6di309h	1	t	0
cmr85uxk10015iestzccbeoin	cmr85uxk10013iestk6di309h	2	f	1
cmr85uxk10016iest6e8opqti	cmr85uxk10013iestk6di309h	3	f	2
\.


--
-- Data for Name: test_questions; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.test_questions (id, "templateId", text, note, points, "order", "createdAt", "updatedAt") FROM stdin;
cmr85uxk10013iestk6di309h	cmr85uxk10012iestqgac3712	test	\N	1	0	2026-07-05 19:05:03.842	2026-07-05 19:05:03.842
\.


--
-- Data for Name: test_templates; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.test_templates (id, "schoolId", "levelId", title, "isActive", "createdAt", "updatedAt") FROM stdin;
cmr85uxk10012iestqgac3712	cmr81j0f800021333yo231pba	cmr81j74100074x8fzk4gbnzb	test cp	t	2026-07-05 19:05:03.842	2026-07-05 19:05:03.842
\.


--
-- Data for Name: user_schools; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.user_schools (id, "userId", "schoolId", role, "createdAt", "updatedAt") FROM stdin;
cmr81j73l00044x8f02zgt6gl	cmr81j73d00024x8f6y2fz2cr	cmr81j0f800021333yo231pba	admin	2026-07-05 17:03:57.873	2026-07-18 18:43:16.481
cmr81j73r00064x8fd1pyd006	cmr81j73d00024x8f6y2fz2cr	cmr81j0fi000413330otuwqay	admin	2026-07-05 17:03:57.879	2026-07-18 18:43:16.486
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: boti_user
--

COPY public.users (id, "schoolId", email, password, role, "isActive", "createdAt", "updatedAt", "employeeId") FROM stdin;
cmr81j73d00024x8f6y2fz2cr	cmr81j0f800021333yo231pba	admin@boti.test	$2a$10$Mqp9U5TR8ZDpOgS3avIV4OnS.pHRZ4u7JvzAwBiiHGd4u4JxUPbZi	admin	t	2026-07-05 17:03:57.865	2026-07-18 18:43:16.472	\N
\.


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: academic_years academic_years_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT academic_years_pkey PRIMARY KEY (id);


--
-- Name: bank_accounts bank_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.bank_accounts
    ADD CONSTRAINT bank_accounts_pkey PRIMARY KEY (id);


--
-- Name: classes classes_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT classes_pkey PRIMARY KEY (id);


--
-- Name: discount_reasons discount_reasons_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.discount_reasons
    ADD CONSTRAINT discount_reasons_pkey PRIMARY KEY (id);


--
-- Name: discounts discounts_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.discounts
    ADD CONSTRAINT discounts_pkey PRIMARY KEY (id);


--
-- Name: document_types document_types_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.document_types
    ADD CONSTRAINT document_types_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: end_of_year_decisions end_of_year_decisions_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.end_of_year_decisions
    ADD CONSTRAINT end_of_year_decisions_pkey PRIMARY KEY (id);


--
-- Name: enrollment_objectives enrollment_objectives_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollment_objectives
    ADD CONSTRAINT enrollment_objectives_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);


--
-- Name: expense_rubriques expense_rubriques_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.expense_rubriques
    ADD CONSTRAINT expense_rubriques_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: facture_lines facture_lines_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.facture_lines
    ADD CONSTRAINT facture_lines_pkey PRIMARY KEY (id);


--
-- Name: factures factures_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.factures
    ADD CONSTRAINT factures_pkey PRIMARY KEY (id);


--
-- Name: grille_tarifs grille_tarifs_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.grille_tarifs
    ADD CONSTRAINT grille_tarifs_pkey PRIMARY KEY (id);


--
-- Name: groups groups_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_pkey PRIMARY KEY (id);


--
-- Name: inscription_documents inscription_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscription_documents
    ADD CONSTRAINT inscription_documents_pkey PRIMARY KEY (id);


--
-- Name: inscription_services inscription_services_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscription_services
    ADD CONSTRAINT inscription_services_pkey PRIMARY KEY (id);


--
-- Name: inscriptions inscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT inscriptions_pkey PRIMARY KEY (id);


--
-- Name: level_tuitions level_tuitions_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.level_tuitions
    ADD CONSTRAINT level_tuitions_pkey PRIMARY KEY (id);


--
-- Name: levels levels_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.levels
    ADD CONSTRAINT levels_pkey PRIMARY KEY (id);


--
-- Name: parents parents_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.parents
    ADD CONSTRAINT parents_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: period_template_slots period_template_slots_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.period_template_slots
    ADD CONSTRAINT period_template_slots_pkey PRIMARY KEY (id);


--
-- Name: period_templates period_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.period_templates
    ADD CONSTRAINT period_templates_pkey PRIMARY KEY (id);


--
-- Name: periods periods_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.periods
    ADD CONSTRAINT periods_pkey PRIMARY KEY (id);


--
-- Name: preinscriptions preinscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.preinscriptions
    ADD CONSTRAINT preinscriptions_pkey PRIMARY KEY (id);


--
-- Name: prospects prospects_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.prospects
    ADD CONSTRAINT prospects_pkey PRIMARY KEY (id);


--
-- Name: receipts receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.receipts
    ADD CONSTRAINT receipts_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: rooms rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);


--
-- Name: schools schools_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.schools
    ADD CONSTRAINT schools_pkey PRIMARY KEY (id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);


--
-- Name: sites sites_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.sites
    ADD CONSTRAINT sites_pkey PRIMARY KEY (id);


--
-- Name: student_exit_documents student_exit_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.student_exit_documents
    ADD CONSTRAINT student_exit_documents_pkey PRIMARY KEY (id);


--
-- Name: student_guardians student_guardians_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.student_guardians
    ADD CONSTRAINT student_guardians_pkey PRIMARY KEY (id);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: test_answers test_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT test_answers_pkey PRIMARY KEY (id);


--
-- Name: test_attempts test_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_pkey PRIMARY KEY (id);


--
-- Name: test_options test_options_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_options
    ADD CONSTRAINT test_options_pkey PRIMARY KEY (id);


--
-- Name: test_questions test_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_questions
    ADD CONSTRAINT test_questions_pkey PRIMARY KEY (id);


--
-- Name: test_templates test_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_templates
    ADD CONSTRAINT test_templates_pkey PRIMARY KEY (id);


--
-- Name: user_schools user_schools_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.user_schools
    ADD CONSTRAINT user_schools_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: academic_years_schoolId_label_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "academic_years_schoolId_label_key" ON public.academic_years USING btree ("schoolId", label);


--
-- Name: bank_accounts_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "bank_accounts_schoolId_idx" ON public.bank_accounts USING btree ("schoolId");


--
-- Name: classes_academicYearId_levelId_section_siteId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "classes_academicYearId_levelId_section_siteId_key" ON public.classes USING btree ("academicYearId", "levelId", section, "siteId");


--
-- Name: classes_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "classes_schoolId_idx" ON public.classes USING btree ("schoolId");


--
-- Name: discount_reasons_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "discount_reasons_schoolId_idx" ON public.discount_reasons USING btree ("schoolId");


--
-- Name: discount_reasons_schoolId_name_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "discount_reasons_schoolId_name_key" ON public.discount_reasons USING btree ("schoolId", name);


--
-- Name: discounts_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "discounts_schoolId_idx" ON public.discounts USING btree ("schoolId");


--
-- Name: document_types_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "document_types_schoolId_idx" ON public.document_types USING btree ("schoolId");


--
-- Name: document_types_schoolId_name_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "document_types_schoolId_name_key" ON public.document_types USING btree ("schoolId", name);


--
-- Name: employees_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "employees_schoolId_idx" ON public.employees USING btree ("schoolId");


--
-- Name: end_of_year_decisions_inscriptionId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "end_of_year_decisions_inscriptionId_key" ON public.end_of_year_decisions USING btree ("inscriptionId");


--
-- Name: end_of_year_decisions_schoolId_fromYearId_decision_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "end_of_year_decisions_schoolId_fromYearId_decision_idx" ON public.end_of_year_decisions USING btree ("schoolId", "fromYearId", decision);


--
-- Name: end_of_year_decisions_studentId_fromYearId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "end_of_year_decisions_studentId_fromYearId_key" ON public.end_of_year_decisions USING btree ("studentId", "fromYearId");


--
-- Name: enrollment_objectives_academicYearId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "enrollment_objectives_academicYearId_idx" ON public.enrollment_objectives USING btree ("academicYearId");


--
-- Name: enrollment_objectives_schoolId_academicYearId_levelId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "enrollment_objectives_schoolId_academicYearId_levelId_key" ON public.enrollment_objectives USING btree ("schoolId", "academicYearId", "levelId");


--
-- Name: enrollments_classId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "enrollments_classId_idx" ON public.enrollments USING btree ("classId");


--
-- Name: enrollments_levelId_academicYearId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "enrollments_levelId_academicYearId_idx" ON public.enrollments USING btree ("levelId", "academicYearId");


--
-- Name: enrollments_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "enrollments_schoolId_idx" ON public.enrollments USING btree ("schoolId");


--
-- Name: enrollments_studentId_levelId_academicYearId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "enrollments_studentId_levelId_academicYearId_key" ON public.enrollments USING btree ("studentId", "levelId", "academicYearId");


--
-- Name: expense_rubriques_schoolId_category_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "expense_rubriques_schoolId_category_idx" ON public.expense_rubriques USING btree ("schoolId", category);


--
-- Name: expense_rubriques_schoolId_category_name_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "expense_rubriques_schoolId_category_name_key" ON public.expense_rubriques USING btree ("schoolId", category, name);


--
-- Name: expenses_schoolId_category_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "expenses_schoolId_category_idx" ON public.expenses USING btree ("schoolId", category);


--
-- Name: expenses_schoolId_spentAt_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "expenses_schoolId_spentAt_idx" ON public.expenses USING btree ("schoolId", "spentAt");


--
-- Name: facture_lines_factureId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "facture_lines_factureId_idx" ON public.facture_lines USING btree ("factureId");


--
-- Name: factures_inscriptionId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "factures_inscriptionId_key" ON public.factures USING btree ("inscriptionId");


--
-- Name: factures_schoolId_number_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "factures_schoolId_number_key" ON public.factures USING btree ("schoolId", number);


--
-- Name: factures_schoolId_status_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "factures_schoolId_status_idx" ON public.factures USING btree ("schoolId", status);


--
-- Name: grille_tarifs_schoolId_levelId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "grille_tarifs_schoolId_levelId_idx" ON public.grille_tarifs USING btree ("schoolId", "levelId");


--
-- Name: grille_tarifs_serviceId_levelId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "grille_tarifs_serviceId_levelId_key" ON public.grille_tarifs USING btree ("serviceId", "levelId");


--
-- Name: groups_code_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX groups_code_key ON public.groups USING btree (code);


--
-- Name: inscription_documents_inscriptionId_documentTypeId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "inscription_documents_inscriptionId_documentTypeId_key" ON public.inscription_documents USING btree ("inscriptionId", "documentTypeId");


--
-- Name: inscription_documents_inscriptionId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "inscription_documents_inscriptionId_idx" ON public.inscription_documents USING btree ("inscriptionId");


--
-- Name: inscription_services_inscriptionId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "inscription_services_inscriptionId_idx" ON public.inscription_services USING btree ("inscriptionId");


--
-- Name: inscription_services_inscriptionId_serviceId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "inscription_services_inscriptionId_serviceId_key" ON public.inscription_services USING btree ("inscriptionId", "serviceId");


--
-- Name: inscriptions_academicYearId_levelId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "inscriptions_academicYearId_levelId_idx" ON public.inscriptions USING btree ("academicYearId", "levelId");


--
-- Name: inscriptions_enrollmentId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "inscriptions_enrollmentId_key" ON public.inscriptions USING btree ("enrollmentId");


--
-- Name: inscriptions_preinscriptionId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "inscriptions_preinscriptionId_key" ON public.inscriptions USING btree ("preinscriptionId");


--
-- Name: inscriptions_prospectId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "inscriptions_prospectId_idx" ON public.inscriptions USING btree ("prospectId");


--
-- Name: inscriptions_schoolId_matricule_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "inscriptions_schoolId_matricule_key" ON public.inscriptions USING btree ("schoolId", matricule);


--
-- Name: inscriptions_schoolId_status_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "inscriptions_schoolId_status_idx" ON public.inscriptions USING btree ("schoolId", status);


--
-- Name: inscriptions_studentId_academicYearId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "inscriptions_studentId_academicYearId_key" ON public.inscriptions USING btree ("studentId", "academicYearId");


--
-- Name: level_tuitions_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "level_tuitions_schoolId_idx" ON public.level_tuitions USING btree ("schoolId");


--
-- Name: level_tuitions_schoolId_levelId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "level_tuitions_schoolId_levelId_key" ON public.level_tuitions USING btree ("schoolId", "levelId");


--
-- Name: parents_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "parents_schoolId_idx" ON public.parents USING btree ("schoolId");


--
-- Name: parents_userId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "parents_userId_key" ON public.parents USING btree ("userId");


--
-- Name: payments_factureId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "payments_factureId_idx" ON public.payments USING btree ("factureId");


--
-- Name: period_template_slots_templateId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "period_template_slots_templateId_idx" ON public.period_template_slots USING btree ("templateId");


--
-- Name: period_template_slots_templateId_order_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "period_template_slots_templateId_order_key" ON public.period_template_slots USING btree ("templateId", "order");


--
-- Name: period_templates_schoolId_cycle_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "period_templates_schoolId_cycle_key" ON public.period_templates USING btree ("schoolId", cycle);


--
-- Name: period_templates_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "period_templates_schoolId_idx" ON public.period_templates USING btree ("schoolId");


--
-- Name: periods_academicYearId_cycle_order_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "periods_academicYearId_cycle_order_key" ON public.periods USING btree ("academicYearId", cycle, "order");


--
-- Name: periods_academicYearId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "periods_academicYearId_idx" ON public.periods USING btree ("academicYearId");


--
-- Name: preinscriptions_schoolId_status_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "preinscriptions_schoolId_status_idx" ON public.preinscriptions USING btree ("schoolId", status);


--
-- Name: prospects_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "prospects_schoolId_idx" ON public.prospects USING btree ("schoolId");


--
-- Name: prospects_schoolId_lastName_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "prospects_schoolId_lastName_idx" ON public.prospects USING btree ("schoolId", "lastName");


--
-- Name: receipts_factureId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "receipts_factureId_key" ON public.receipts USING btree ("factureId");


--
-- Name: receipts_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "receipts_schoolId_idx" ON public.receipts USING btree ("schoolId");


--
-- Name: receipts_schoolId_number_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "receipts_schoolId_number_key" ON public.receipts USING btree ("schoolId", number);


--
-- Name: role_permissions_roleId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "role_permissions_roleId_idx" ON public.role_permissions USING btree ("roleId");


--
-- Name: role_permissions_roleId_schoolId_permission_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "role_permissions_roleId_schoolId_permission_key" ON public.role_permissions USING btree ("roleId", "schoolId", permission);


--
-- Name: role_permissions_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "role_permissions_schoolId_idx" ON public.role_permissions USING btree ("schoolId");


--
-- Name: roles_name_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX roles_name_key ON public.roles USING btree (name);


--
-- Name: rooms_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "rooms_schoolId_idx" ON public.rooms USING btree ("schoolId");


--
-- Name: rooms_schoolId_name_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "rooms_schoolId_name_key" ON public.rooms USING btree ("schoolId", name);


--
-- Name: schools_groupId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "schools_groupId_idx" ON public.schools USING btree ("groupId");


--
-- Name: services_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "services_schoolId_idx" ON public.services USING btree ("schoolId");


--
-- Name: services_schoolId_name_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "services_schoolId_name_key" ON public.services USING btree ("schoolId", name);


--
-- Name: sites_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "sites_schoolId_idx" ON public.sites USING btree ("schoolId");


--
-- Name: student_exit_documents_decisionId_documentTypeId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "student_exit_documents_decisionId_documentTypeId_key" ON public.student_exit_documents USING btree ("decisionId", "documentTypeId");


--
-- Name: student_exit_documents_decisionId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "student_exit_documents_decisionId_idx" ON public.student_exit_documents USING btree ("decisionId");


--
-- Name: student_guardians_parentId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "student_guardians_parentId_idx" ON public.student_guardians USING btree ("parentId");


--
-- Name: student_guardians_studentId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "student_guardians_studentId_idx" ON public.student_guardians USING btree ("studentId");


--
-- Name: student_guardians_studentId_parentId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "student_guardians_studentId_parentId_key" ON public.student_guardians USING btree ("studentId", "parentId");


--
-- Name: students_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "students_schoolId_idx" ON public.students USING btree ("schoolId");


--
-- Name: test_answers_attemptId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "test_answers_attemptId_idx" ON public.test_answers USING btree ("attemptId");


--
-- Name: test_answers_attemptId_questionId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "test_answers_attemptId_questionId_key" ON public.test_answers USING btree ("attemptId", "questionId");


--
-- Name: test_attempts_inscriptionId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "test_attempts_inscriptionId_idx" ON public.test_attempts USING btree ("inscriptionId");


--
-- Name: test_attempts_templateId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "test_attempts_templateId_idx" ON public.test_attempts USING btree ("templateId");


--
-- Name: test_attempts_token_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX test_attempts_token_key ON public.test_attempts USING btree (token);


--
-- Name: test_options_questionId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "test_options_questionId_idx" ON public.test_options USING btree ("questionId");


--
-- Name: test_questions_templateId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "test_questions_templateId_idx" ON public.test_questions USING btree ("templateId");


--
-- Name: test_templates_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "test_templates_schoolId_idx" ON public.test_templates USING btree ("schoolId");


--
-- Name: test_templates_schoolId_levelId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "test_templates_schoolId_levelId_key" ON public.test_templates USING btree ("schoolId", "levelId");


--
-- Name: user_schools_schoolId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "user_schools_schoolId_idx" ON public.user_schools USING btree ("schoolId");


--
-- Name: user_schools_userId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "user_schools_userId_idx" ON public.user_schools USING btree ("userId");


--
-- Name: user_schools_userId_schoolId_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX "user_schools_userId_schoolId_key" ON public.user_schools USING btree ("userId", "schoolId");


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: users_employeeId_idx; Type: INDEX; Schema: public; Owner: boti_user
--

CREATE INDEX "users_employeeId_idx" ON public.users USING btree ("employeeId");


--
-- Name: academic_years academic_years_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.academic_years
    ADD CONSTRAINT "academic_years_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: bank_accounts bank_accounts_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.bank_accounts
    ADD CONSTRAINT "bank_accounts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: classes classes_academicYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT "classes_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: classes classes_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT "classes_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: classes classes_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT "classes_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: classes classes_siteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.classes
    ADD CONSTRAINT "classes_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES public.sites(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: discount_reasons discount_reasons_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.discount_reasons
    ADD CONSTRAINT "discount_reasons_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: discounts discounts_reasonId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.discounts
    ADD CONSTRAINT "discounts_reasonId_fkey" FOREIGN KEY ("reasonId") REFERENCES public.discount_reasons(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: discounts discounts_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.discounts
    ADD CONSTRAINT "discounts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: document_types document_types_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.document_types
    ADD CONSTRAINT "document_types_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: employees employees_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT "employees_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: end_of_year_decisions end_of_year_decisions_fromYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.end_of_year_decisions
    ADD CONSTRAINT "end_of_year_decisions_fromYearId_fkey" FOREIGN KEY ("fromYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: end_of_year_decisions end_of_year_decisions_inscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.end_of_year_decisions
    ADD CONSTRAINT "end_of_year_decisions_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES public.inscriptions(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: end_of_year_decisions end_of_year_decisions_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.end_of_year_decisions
    ADD CONSTRAINT "end_of_year_decisions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: end_of_year_decisions end_of_year_decisions_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.end_of_year_decisions
    ADD CONSTRAINT "end_of_year_decisions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: end_of_year_decisions end_of_year_decisions_toYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.end_of_year_decisions
    ADD CONSTRAINT "end_of_year_decisions_toYearId_fkey" FOREIGN KEY ("toYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: enrollment_objectives enrollment_objectives_academicYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollment_objectives
    ADD CONSTRAINT "enrollment_objectives_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: enrollment_objectives enrollment_objectives_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollment_objectives
    ADD CONSTRAINT "enrollment_objectives_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: enrollment_objectives enrollment_objectives_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollment_objectives
    ADD CONSTRAINT "enrollment_objectives_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: enrollments enrollments_academicYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT "enrollments_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: enrollments enrollments_classId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT "enrollments_classId_fkey" FOREIGN KEY ("classId") REFERENCES public.classes(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: enrollments enrollments_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT "enrollments_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT "enrollments_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: enrollments enrollments_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT "enrollments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: expense_rubriques expense_rubriques_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.expense_rubriques
    ADD CONSTRAINT "expense_rubriques_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: expenses expenses_rubriqueId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT "expenses_rubriqueId_fkey" FOREIGN KEY ("rubriqueId") REFERENCES public.expense_rubriques(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: expenses expenses_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT "expenses_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: facture_lines facture_lines_factureId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.facture_lines
    ADD CONSTRAINT "facture_lines_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES public.factures(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: facture_lines facture_lines_serviceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.facture_lines
    ADD CONSTRAINT "facture_lines_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES public.services(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: factures factures_inscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.factures
    ADD CONSTRAINT "factures_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES public.inscriptions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: factures factures_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.factures
    ADD CONSTRAINT "factures_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: grille_tarifs grille_tarifs_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.grille_tarifs
    ADD CONSTRAINT "grille_tarifs_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: grille_tarifs grille_tarifs_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.grille_tarifs
    ADD CONSTRAINT "grille_tarifs_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: grille_tarifs grille_tarifs_serviceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.grille_tarifs
    ADD CONSTRAINT "grille_tarifs_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES public.services(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscription_documents inscription_documents_documentTypeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscription_documents
    ADD CONSTRAINT "inscription_documents_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES public.document_types(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscription_documents inscription_documents_inscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscription_documents
    ADD CONSTRAINT "inscription_documents_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES public.inscriptions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscription_services inscription_services_inscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscription_services
    ADD CONSTRAINT "inscription_services_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES public.inscriptions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscription_services inscription_services_serviceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscription_services
    ADD CONSTRAINT "inscription_services_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES public.services(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscriptions inscriptions_academicYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscriptions inscriptions_enrollmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES public.enrollments(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inscriptions inscriptions_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: inscriptions inscriptions_preinscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_preinscriptionId_fkey" FOREIGN KEY ("preinscriptionId") REFERENCES public.preinscriptions(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inscriptions inscriptions_prospectId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_prospectId_fkey" FOREIGN KEY ("prospectId") REFERENCES public.prospects(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inscriptions inscriptions_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inscriptions inscriptions_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.inscriptions
    ADD CONSTRAINT "inscriptions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: level_tuitions level_tuitions_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.level_tuitions
    ADD CONSTRAINT "level_tuitions_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: level_tuitions level_tuitions_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.level_tuitions
    ADD CONSTRAINT "level_tuitions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: levels levels_nextLevelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.levels
    ADD CONSTRAINT "levels_nextLevelId_fkey" FOREIGN KEY ("nextLevelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: parents parents_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.parents
    ADD CONSTRAINT "parents_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: parents parents_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.parents
    ADD CONSTRAINT "parents_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: payments payments_factureId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT "payments_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES public.factures(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: period_template_slots period_template_slots_templateId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.period_template_slots
    ADD CONSTRAINT "period_template_slots_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES public.period_templates(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: period_templates period_templates_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.period_templates
    ADD CONSTRAINT "period_templates_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: periods periods_academicYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.periods
    ADD CONSTRAINT "periods_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: preinscriptions preinscriptions_academicYearId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.preinscriptions
    ADD CONSTRAINT "preinscriptions_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES public.academic_years(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: preinscriptions preinscriptions_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.preinscriptions
    ADD CONSTRAINT "preinscriptions_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: preinscriptions preinscriptions_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.preinscriptions
    ADD CONSTRAINT "preinscriptions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: prospects prospects_parentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.prospects
    ADD CONSTRAINT "prospects_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES public.parents(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: prospects prospects_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.prospects
    ADD CONSTRAINT "prospects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: receipts receipts_factureId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.receipts
    ADD CONSTRAINT "receipts_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES public.factures(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: receipts receipts_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.receipts
    ADD CONSTRAINT "receipts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT "role_permissions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: rooms rooms_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT "rooms_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: rooms rooms_siteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT "rooms_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES public.sites(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: schools schools_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.schools
    ADD CONSTRAINT "schools_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public.groups(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: services services_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT "services_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: sites sites_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.sites
    ADD CONSTRAINT "sites_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: student_exit_documents student_exit_documents_decisionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.student_exit_documents
    ADD CONSTRAINT "student_exit_documents_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES public.end_of_year_decisions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: student_exit_documents student_exit_documents_documentTypeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.student_exit_documents
    ADD CONSTRAINT "student_exit_documents_documentTypeId_fkey" FOREIGN KEY ("documentTypeId") REFERENCES public.document_types(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: student_guardians student_guardians_parentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.student_guardians
    ADD CONSTRAINT "student_guardians_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES public.parents(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: student_guardians student_guardians_studentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.student_guardians
    ADD CONSTRAINT "student_guardians_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES public.students(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: students students_parentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT "students_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES public.parents(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: students students_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT "students_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_answers test_answers_attemptId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT "test_answers_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES public.test_attempts(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_answers test_answers_questionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_answers
    ADD CONSTRAINT "test_answers_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES public.test_questions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_attempts test_attempts_inscriptionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT "test_attempts_inscriptionId_fkey" FOREIGN KEY ("inscriptionId") REFERENCES public.inscriptions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_attempts test_attempts_templateId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT "test_attempts_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES public.test_templates(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_options test_options_questionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_options
    ADD CONSTRAINT "test_options_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES public.test_questions(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_questions test_questions_templateId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_questions
    ADD CONSTRAINT "test_questions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES public.test_templates(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_templates test_templates_levelId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_templates
    ADD CONSTRAINT "test_templates_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES public.levels(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: test_templates test_templates_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.test_templates
    ADD CONSTRAINT "test_templates_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: user_schools user_schools_role_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.user_schools
    ADD CONSTRAINT user_schools_role_fkey FOREIGN KEY (role) REFERENCES public.roles(name) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: user_schools user_schools_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.user_schools
    ADD CONSTRAINT "user_schools_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: user_schools user_schools_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.user_schools
    ADD CONSTRAINT "user_schools_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: users users_employeeId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES public.employees(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_role_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_fkey FOREIGN KEY (role) REFERENCES public.roles(name) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: users users_schoolId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: boti_user
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict bhMRLUrbF2DPTcKBMF4fZ1tOT07QcxUc0PmpFL9zkVmGJbCGKkxtpEl6s5QkPuY

