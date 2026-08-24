--
-- PostgreSQL database dump
--

\restrict 0b4JyX8e1qq181BLBLRvtDlIVfSecm8jwVa3oekWM8GQBfBUDEzzq5QxgeM9n0q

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

--
-- Data for Name: groups; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.groups (id, name, code, address, phone, email, logo, "createdAt", "updatedAt") FROM stdin;
cms9amf4700008dv2l577av9x	Demo Groupe Scolaire	BOOT	\N	\N	\N	\N	2026-07-31 18:45:53.287	2026-07-31 18:45:53.287
\.


--
-- Data for Name: schools; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.schools (id, name, address, phone, email, logo, "createdAt", "updatedAt", "groupId", "nAutorisation", ville, "yearStartDay", "yearStartMonth", "yearEndDay", "yearEndMonth", "paymentGraceDays", "maxClassesPerTeacher", "teachingDays", "dayStartTime", "dayEndTime", "slotMinutes", "maxEvaluationsPerDay", "maxEvaluationsPerWeek") FROM stdin;
cms9amf4v00028dv2ukwnqwnv	Demo École Centre	\N	\N	\N	\N	2026-07-31 18:45:53.31	2026-08-13 12:36:35.804	cms9amf4700008dv2l577av9x	\N	\N	1	7	30	6	3	2	{1,2,3,4,5}	08:00	18:00	30	\N	\N
cmshi6qya0002kwhyjp1yh4zn	Demo École Nord	\N	\N	\N	\N	2026-08-06 12:39:48.467	2026-08-06 12:39:48.467	cms9amf4700008dv2l577av9x	\N	\N	1	9	30	6	0	\N	{1,2,3,4,5,6}	08:00	18:00	30	\N	\N
\.


--
-- Data for Name: academic_years; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.academic_years (id, "schoolId", label, "startDate", "endDate", "isCurrent", "createdAt", "updatedAt", status, "reopenedAt") FROM stdin;
cms9amfg8000f8dv2umyctbja	cms9amf4v00028dv2ukwnqwnv	2025/2026	2025-09-01 00:00:00	2026-06-30 00:00:00	f	2026-07-31 18:45:53.72	2026-07-31 19:37:10.781	archived	\N
cmsala587000hlqg250f7ytcm	cms9amf4v00028dv2ukwnqwnv	2027/2028	2027-07-01 00:00:00	2028-06-30 00:00:00	f	2026-08-01 16:32:02.552	2026-08-01 16:32:02.552	upcoming	\N
cms9cgdpo0001cqws38whhybl	cms9amf4v00028dv2ukwnqwnv	2026/2027	2026-07-01 00:00:00	2027-06-30 00:00:00	t	2026-07-31 19:37:10.764	2026-08-01 16:32:02.579	active	\N
\.


--
-- Data for Name: postes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.postes (id, "schoolId", label, family, "order", "isActive", "createdAt", "updatedAt") FROM stdin;
30ef886d-a121-4701-9c28-c1712d023cac	cmshi6qya0002kwhyjp1yh4zn	Professeur	teacher	10	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
3fafd79c-ef61-4cf4-9306-22d6e7910060	cmshi6qya0002kwhyjp1yh4zn	Professeur principal	teacher	20	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
f1bb5024-6b32-4d92-832a-c08d1c8bdb35	cmshi6qya0002kwhyjp1yh4zn	Éducatrice	teacher	30	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
a4cf526d-4427-4dab-8f96-124579750eba	cmshi6qya0002kwhyjp1yh4zn	Directeur / Directrice	admin	40	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
30fb951c-0c82-41e2-8ab7-e977f84ccec4	cmshi6qya0002kwhyjp1yh4zn	Responsable pédagogique	admin	50	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
63c7f225-5834-4f90-80bc-d064d3636471	cmshi6qya0002kwhyjp1yh4zn	Surveillant général	admin	60	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
2e8eaa43-9cb0-4c37-b0bf-0a3188451f76	cmshi6qya0002kwhyjp1yh4zn	Censeur	admin	70	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
ee20f5ac-2fb5-4ee6-9eb3-5c17a7446e25	cmshi6qya0002kwhyjp1yh4zn	Secrétaire	admin	80	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
3d3c113b-9f54-4528-9d31-e0dbc9184a57	cmshi6qya0002kwhyjp1yh4zn	Agent financier (caissier)	admin	90	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
8c5a9b61-4cb8-45ae-8922-c1631d7ad24d	cmshi6qya0002kwhyjp1yh4zn	Assistant(e) RH	admin	100	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
a72e6288-b84a-4975-9a96-899001eaba92	cmshi6qya0002kwhyjp1yh4zn	Agent de transport	support	110	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
17e54520-c9f1-4f46-85a1-a7afcb2eca94	cmshi6qya0002kwhyjp1yh4zn	Agent de sortie	support	120	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
60f130e0-8997-4e8f-916a-b865d17870dc	cmshi6qya0002kwhyjp1yh4zn	Agent d'entretien	support	130	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
35ccc923-eb77-443d-aa1b-c10f1875e233	cmshi6qya0002kwhyjp1yh4zn	Infirmier / Infirmière	support	140	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
7f8743dc-c20b-41c6-8e01-580e9fe53dbf	cmshi6qya0002kwhyjp1yh4zn	Responsable IT	support	150	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
d3128aa6-8154-4c07-acce-4edee19b723a	cms9amf4v00028dv2ukwnqwnv	Directeur / Directrice	admin	40	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
79e05bd3-a9d6-4628-8d00-4903a53f96be	cms9amf4v00028dv2ukwnqwnv	Responsable pédagogique	admin	50	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
744fc276-4153-4d01-983b-4eeb013dfceb	cms9amf4v00028dv2ukwnqwnv	Surveillant général	admin	60	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
0be7b6dc-f218-4aba-a281-fe806546ac53	cms9amf4v00028dv2ukwnqwnv	Censeur	admin	70	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
eae9b823-86c4-4273-aae1-07fb23216a2b	cms9amf4v00028dv2ukwnqwnv	Secrétaire	admin	80	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
d812e330-e40d-45ce-bfa0-47343070e485	cms9amf4v00028dv2ukwnqwnv	Agent financier (caissier)	admin	90	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
3805bba4-d1b7-47f0-8106-36e3226d470d	cms9amf4v00028dv2ukwnqwnv	Assistant(e) RH	admin	100	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
a8fb2552-d4b3-430c-a97b-98b5be4ae857	cms9amf4v00028dv2ukwnqwnv	Agent de transport	support	110	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
e1867bc4-031b-40f0-b967-75ed04373b14	cms9amf4v00028dv2ukwnqwnv	Agent de sortie	support	120	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
9676d0a3-4cc2-48d5-b219-68293e60d565	cms9amf4v00028dv2ukwnqwnv	Agent d'entretien	support	130	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
a1df6317-03a2-43a4-9e91-1abce820ca9e	cms9amf4v00028dv2ukwnqwnv	Infirmier / Infirmière	support	140	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
b3987165-c402-4a19-b7b5-79c54b11ff7e	cms9amf4v00028dv2ukwnqwnv	Responsable IT	support	150	t	2026-08-08 20:08:04.501	2026-08-08 20:08:04.501
cmsrgmft90031xskcqo4u2d62	cms9amf4v00028dv2ukwnqwnv	Professeur	teacher	10	t	2026-08-13 11:53:43.053	2026-08-13 11:53:43.053
cmsrgmftj0033xskcpgbiateb	cms9amf4v00028dv2ukwnqwnv	Professeur principal	teacher	20	t	2026-08-13 11:53:43.064	2026-08-13 11:53:43.064
cmsrgmftv0035xskctfn64n3x	cms9amf4v00028dv2ukwnqwnv	Éducatrice	teacher	30	t	2026-08-13 11:53:43.076	2026-08-13 11:53:43.076
\.


--
-- Data for Name: employees; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employees (id, "schoolId", "firstName", "lastName", email, phone, "jobTitle", type, "hireDate", "isActive", "createdAt", "updatedAt", "archiveReason", "archivedAt", status, "posteId", "posteLabel", photo) FROM stdin;
cmsrgsn7l0037xskc6dwj209b	cms9amf4v00028dv2ukwnqwnv	Hamid	saili	hamid@gmail.com	0634593328	\N	admin	2026-08-13 00:00:00	t	2026-08-13 11:58:32.577	2026-08-13 12:54:49.627	\N	\N	active	d3128aa6-8154-4c07-acce-4edee19b723a	Directeur / Directrice	employees/cmsrgsn7l0037xskc6dwj209b/photo
cmsrj148q00d8yke3wghicsks	cms9amf4v00028dv2ukwnqwnv	Fatima	BENNANI	\N	0661234501	\N	teacher	2026-09-01 00:00:00	t	2026-08-13 13:01:07.131	2026-08-13 13:01:07.131	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrj149u00dcyke3vx8nxlmo	cms9amf4v00028dv2ukwnqwnv	Youssef	ALAOUI	\N	0661234502	\N	teacher	2026-09-01 00:00:00	t	2026-08-13 13:01:07.171	2026-08-13 13:01:07.171	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrj14dj00dsyke3a1k9ayme	cms9amf4v00028dv2ukwnqwnv	Salma	AMRANI	\N	0661234507	\N	teacher	2026-09-01 00:00:00	t	2026-08-13 13:01:07.304	2026-08-13 13:01:07.304	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrj14g900dzyke3b32lu26x	cms9amf4v00028dv2ukwnqwnv	Omar	LAMRANI	\N	0661234508	\N	teacher	2026-09-01 00:00:00	t	2026-08-13 13:01:07.4	2026-08-13 13:01:07.4	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrix50700c9yke3rhvvmt3z	cms9amf4v00028dv2ukwnqwnv	assouli	mohamed	assouli@gmail.com	1234567890	\N	support	2026-08-13 00:00:00	t	2026-08-13 12:58:01.495	2026-08-13 13:03:32.876	\N	\N	active	b3987165-c402-4a19-b7b5-79c54b11ff7e	Responsable IT	\N
cmsrj14bj00dkyke3ro7ai73f	cms9amf4v00028dv2ukwnqwnv	Rachid	TAZI	Rachid@gmail.com	0661234504	\N	admin	2026-08-01 00:00:00	t	2026-08-13 13:01:07.231	2026-08-13 13:04:45.758	\N	\N	active	79e05bd3-a9d6-4628-8d00-4903a53f96be	Responsable pédagogique	\N
cmsrj14ao00dgyke3x2wk3vun	cms9amf4v00028dv2ukwnqwnv	Khadija	IDRISSI	Khadija@gmail.com	0661234503	\N	admin	2026-09-01 00:00:00	t	2026-08-13 13:01:07.201	2026-08-13 13:05:37.48	\N	\N	active	3805bba4-d1b7-47f0-8106-36e3226d470d	Assistant(e) RH	\N
cmsrj14ce00doyke3ye33xkqg	cms9amf4v00028dv2ukwnqwnv	Nadia	CHERKAOUI	Nadia@gmail.com	0661234505	\N	admin	2026-09-01 00:00:00	t	2026-08-13 13:01:07.262	2026-08-13 13:06:08.463	\N	\N	active	d812e330-e40d-45ce-bfa0-47343070e485	Agent financier (caissier)	\N
cmsrlkov600zdf5cwkau0vw7b	cms9amf4v00028dv2ukwnqwnv	Zineb	HASSANI	\N	0663200201	\N	teacher	2026-07-01 00:00:00	t	2026-08-13 14:12:19.555	2026-08-13 14:12:19.555	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrlkoxw00zif5cwkt0dejzx	cms9amf4v00028dv2ukwnqwnv	Abdellah	MOUJAHID	\N	0663200202	\N	teacher	2026-07-01 00:00:00	t	2026-08-13 14:12:19.653	2026-08-13 14:12:19.653	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrlkozk00zof5cw3t7bjicw	cms9amf4v00028dv2ukwnqwnv	Imane	BENSAID	\N	0663200203	\N	teacher	2026-07-01 00:00:00	t	2026-08-13 14:12:19.712	2026-08-13 14:12:19.712	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrlkp2800zwf5cwaoqhhk3q	cms9amf4v00028dv2ukwnqwnv	Mustapha	RIFFI	\N	0663200204	\N	teacher	2026-07-01 00:00:00	t	2026-08-13 14:12:19.809	2026-08-13 14:12:19.809	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
cmsrlkp4f0101f5cwe662quej	cms9amf4v00028dv2ukwnqwnv	Ghita	DAOUDI	\N	0663200205	\N	teacher	2026-07-01 00:00:00	t	2026-08-13 14:12:19.887	2026-08-13 14:12:19.887	\N	\N	active	cmsrgmft90031xskcqo4u2d62	Professeur	\N
\.


--
-- Data for Name: levels; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.levels (id, cycle, "labelFr", "labelAr", "labelMassar", "order", "createdAt", "updatedAt", code, "isActive", "nextLevelId", "evaluationKinds", "admissionTestRequired") FROM stdin;
cmsreivmh00be14mrhqbtir6a	Préscolaire	PS	\N	\N	0	2026-08-13 10:54:57.689	2026-08-13 11:45:50.027	PS	t	cmsrej8e300bg14mr9ebfe6c5	{}	f
cmsrej8e300bg14mr9ebfe6c5	Préscolaire	MS	\N	\N	1	2026-08-13 10:55:14.231	2026-08-13 11:45:50.027	MS	t	cmsrejpa100bi14mr63n349g5	{}	f
cmsrejpa100bi14mr63n349g5	Préscolaire	GS	\N	\N	2	2026-08-13 10:55:36.119	2026-08-13 11:45:50.027	GS	t	cmsrek4hw00bk14mr5jk76k9m	{}	f
cmsrek4hw00bk14mr5jk76k9m	Primaire	CP	\N	\N	3	2026-08-13 10:55:55.842	2026-08-13 11:45:50.027	CP	t	cmsrekmcw00bm14mr4rv7t04c	{controle_continu}	t
cmsrekmcw00bm14mr4rv7t04c	Primaire	CE1	\N	\N	4	2026-08-13 10:56:18.992	2026-08-13 13:58:53.242	CE1	t	cmsrkugne00awf5cwk6hqwb86	{controle_continu}	t
cmsrkugo000axf5cw4hrb81ok	Primaire	CE3	\N	\N	962	2026-08-13 13:51:55.872	2026-08-13 13:58:33.778	CE3	t	\N	{}	t
cmsrkugne00awf5cwk6hqwb86	Primaire	CE2	\N	\N	961	2026-08-13 13:51:55.85	2026-08-13 13:58:48.846	CE2	t	cmsrkugo000axf5cw4hrb81ok	{}	t
\.


--
-- Data for Name: sites; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.sites (id, "schoolId", name, address, "createdAt", "updatedAt", description, email, gsm, "isActive") FROM stdin;
cmsref7r800b614mra9o031p1	cms9amf4v00028dv2ukwnqwnv	site sidi moumen	sidi moumen	2026-08-13 10:52:06.788	2026-08-13 10:52:06.788	test	site@gmail.com	1234567890	t
\.


--
-- Data for Name: classes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.classes (id, "schoolId", "levelId", "academicYearId", "siteId", section, "displayName", capacity, "createdAt", "updatedAt", "masarTitle", "titulaireId") FROM stdin;
cmsreqcsz00fz14mrl3adh66g	cms9amf4v00028dv2ukwnqwnv	cmsreivmh00be14mrhqbtir6a	cmsala587000hlqg250f7ytcm	\N	GREEN	PS GREEN	20	2026-08-13 11:00:46.548	2026-08-13 11:00:46.548	\N	\N
cmsreqct700g114mriv2rvzfo	cms9amf4v00028dv2ukwnqwnv	cmsreivmh00be14mrhqbtir6a	cmsala587000hlqg250f7ytcm	\N	RED	PS RED	20	2026-08-13 11:00:46.555	2026-08-13 11:00:46.555	\N	\N
cmsrkxcc200e7f5cw7pmazkyb	cms9amf4v00028dv2ukwnqwnv	cmsreivmh00be14mrhqbtir6a	cms9cgdpo0001cqws38whhybl	\N	RED	PS RED	30	2026-08-13 13:54:10.226	2026-08-13 13:54:10.226	\N	\N
cmsrkxz8i00eaf5cwfxmg1n5v	cms9amf4v00028dv2ukwnqwnv	cmsrej8e300bg14mr9ebfe6c5	cms9cgdpo0001cqws38whhybl	\N	green	MS green	30	2026-08-13 13:54:39.906	2026-08-13 13:54:39.906	\N	\N
cmsrkzgf400edf5cw084z1s5c	cms9amf4v00028dv2ukwnqwnv	cmsrejpa100bi14mr63n349g5	cms9cgdpo0001cqws38whhybl	\N	green	GS green	30	2026-08-13 13:55:48.832	2026-08-13 13:55:48.832	\N	\N
cmsrl0wfp00egf5cwfx7zou4k	cms9amf4v00028dv2ukwnqwnv	cmsrek4hw00bk14mr5jk76k9m	cms9cgdpo0001cqws38whhybl	\N	Yellow	CP Yellow	30	2026-08-13 13:56:56.246	2026-08-13 13:56:56.246	\N	\N
cmsrl1bt500ejf5cwtn904918	cms9amf4v00028dv2ukwnqwnv	cmsrekmcw00bm14mr4rv7t04c	cms9cgdpo0001cqws38whhybl	\N	RED	CE1 RED	30	2026-08-13 13:57:16.169	2026-08-13 13:57:16.169	\N	\N
\.


--
-- Data for Name: disciplines; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.disciplines (id, "schoolId", label, "order", "isActive", "createdAt", "updatedAt") FROM stdin;
d82b0148-be51-458b-861f-7f3cc80df4fd	cmshi6qya0002kwhyjp1yh4zn	Matières scientifiques	1	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
342ff5e6-3798-48e8-ac74-519336dceff7	cmshi6qya0002kwhyjp1yh4zn	Matières littéraires	2	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
b94b93fd-ef77-4d7d-9fe5-71ffdb98224c	cmshi6qya0002kwhyjp1yh4zn	Matières artistiques	3	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
7e221af0-31a0-4b84-b8b1-69549b2ae689	cmshi6qya0002kwhyjp1yh4zn	Matières sportives	4	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
ec00ae0d-b4fe-4144-8693-7fd22169adc6	cmshi6qya0002kwhyjp1yh4zn	Matières parascolaires	5	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
3a799757-dd0d-4d05-9596-2c308ef7f1b9	cmshi6qya0002kwhyjp1yh4zn	Ingénierie	6	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
9ad66a7e-370c-429c-9497-bee9d19c0571	cmshi6qya0002kwhyjp1yh4zn	Extra	7	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
115dde92-9d43-424e-9981-f68fca5185a5	cms9amf4v00028dv2ukwnqwnv	Matières scientifiques	1	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
8ba21def-eb56-46a4-be2d-bb04e241b77f	cms9amf4v00028dv2ukwnqwnv	Matières littéraires	2	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
d1a1dffb-f8c8-4d54-8143-66d6b44ab3fe	cms9amf4v00028dv2ukwnqwnv	Matières artistiques	3	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
a172275f-35f1-4e2d-ac0d-908c2b7f9270	cms9amf4v00028dv2ukwnqwnv	Matières sportives	4	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
01da68d6-d5e1-4305-b704-ccbd47c5391e	cms9amf4v00028dv2ukwnqwnv	Matières parascolaires	5	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
e903a6cd-2d62-43b7-97c1-95d2ee91ddac	cms9amf4v00028dv2ukwnqwnv	Ingénierie	6	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
e43603e7-9ecc-4bd5-b12a-aba0744ac266	cms9amf4v00028dv2ukwnqwnv	Extra	7	t	2026-08-07 21:21:57.156	2026-08-07 21:21:57.156
\.


--
-- Data for Name: rooms; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.rooms (id, "schoolId", "siteId", name, code, capacity, type, "isActive", "createdAt", "updatedAt") FROM stdin;
cmsreghru00b814mr3c0h96ow	cms9amf4v00028dv2ukwnqwnv	cmsref7r800b614mra9o031p1	salle 1	salle 1	30	classroom	t	2026-08-13 10:53:06.426	2026-08-13 10:53:06.426
cmsrehjc100ba14mrovx3brlq	cms9amf4v00028dv2ukwnqwnv	cmsref7r800b614mra9o031p1	salle 2	salle 2	30	classroom	t	2026-08-13 10:53:55.105	2026-08-13 10:53:55.105
cmsrei71u00bc14mro6n3244h	cms9amf4v00028dv2ukwnqwnv	cmsref7r800b614mra9o031p1	Labo 1	Labo 1	15	lab	t	2026-08-13 10:54:25.842	2026-08-13 10:54:25.842
\.


--
-- Data for Name: unites; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.unites (id, "schoolId", "disciplineId", "labelFr", "labelAr", "labelMassar", "isRtl", "colorBg", "colorText", logo, "order", "isActive", "createdAt", "updatedAt") FROM stdin;
cmskwlo5a00301flt3vt4008x	cms9amf4v00028dv2ukwnqwnv	8ba21def-eb56-46a4-be2d-bb04e241b77f	Éducation islamique	التربية الإسلامية	التربية الإسلامية	f	#0f766e	#ffffff	\N	10	t	2026-08-08 21:46:37.823	2026-08-08 21:46:37.823
cmskwlo5p00321flt3zrjfasf	cms9amf4v00028dv2ukwnqwnv	8ba21def-eb56-46a4-be2d-bb04e241b77f	Arabe	اللغة العربية	اللغة العربية	f	#b91c1c	#ffffff	\N	20	t	2026-08-08 21:46:37.837	2026-08-08 21:46:37.837
cmskwlo6700341fltrezp3w77	cms9amf4v00028dv2ukwnqwnv	8ba21def-eb56-46a4-be2d-bb04e241b77f	Français	اللغة الفرنسية	اللغة الفرنسية	f	#1d4ed8	#ffffff	\N	30	t	2026-08-08 21:46:37.855	2026-08-08 21:46:37.855
cmskwlo6n00361fltvj84yo1p	cms9amf4v00028dv2ukwnqwnv	115dde92-9d43-424e-9981-f68fca5185a5	Mathématiques	الرياضيات	الرياضيات	f	#7c3aed	#ffffff	\N	40	t	2026-08-08 21:46:37.871	2026-08-08 21:46:37.871
cmskwlo6z00381flt759c1q81	cms9amf4v00028dv2ukwnqwnv	115dde92-9d43-424e-9981-f68fca5185a5	Activité scientifique	النشاط العلمي	النشاط العلمي	f	#047857	#ffffff	\N	50	t	2026-08-08 21:46:37.883	2026-08-08 21:46:37.883
cmskwlo7l003a1flt94lktm48	cms9amf4v00028dv2ukwnqwnv	d1a1dffb-f8c8-4d54-8143-66d6b44ab3fe	Éducation artistique	التربية الفنية	التربية الفنية	f	#c2410c	#ffffff	\N	60	t	2026-08-08 21:46:37.905	2026-08-08 21:46:37.905
cmskwlo81003c1flt1tvosri0	cms9amf4v00028dv2ukwnqwnv	a172275f-35f1-4e2d-ac0d-908c2b7f9270	Éducation physique	التربية البدنية	التربية البدنية	f	#0369a1	#ffffff	\N	70	t	2026-08-08 21:46:37.922	2026-08-08 21:46:37.922
\.


--
-- Data for Name: cours; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cours (id, "schoolId", "academicYearId", "classId", "uniteId", "employeeId", "roomId", weekday, "startTime", "endTime", note, "createdAt", "updatedAt") FROM stdin;
cmsrlwygc015rf5cw0bi08uwt	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6700341fltrezp3w77	cmsrlkozk00zof5cw3t7bjicw	cmsreghru00b814mr3c0h96ow	2	08:00	10:00	\N	2026-08-13 14:21:51.852	2026-08-13 14:21:51.852
cmsrlwyhy015tf5cwj1zqvz9k	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6700341fltrezp3w77	cmsrlkozk00zof5cw3t7bjicw	cmsreghru00b814mr3c0h96ow	2	10:00	12:00	\N	2026-08-13 14:21:51.91	2026-08-13 14:21:51.91
cmsrlwyj4015vf5cwqwxz7ek5	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6700341fltrezp3w77	cmsrlkozk00zof5cw3t7bjicw	cmsreghru00b814mr3c0h96ow	4	08:00	10:00	\N	2026-08-13 14:21:51.952	2026-08-13 14:21:51.952
cmsrlwyl1015xf5cwfkupavwr	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6700341fltrezp3w77	cmsrlkozk00zof5cw3t7bjicw	cmsreghru00b814mr3c0h96ow	4	10:00	12:00	\N	2026-08-13 14:21:52.021	2026-08-13 14:21:52.021
cmsrlwyn6015zf5cwypmm5lwt	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5a00301flt3vt4008x	cmsrj14g900dzyke3b32lu26x	cmsreghru00b814mr3c0h96ow	1	14:00	15:00	\N	2026-08-13 14:21:52.098	2026-08-13 14:21:52.098
cmsrlwyo30161f5cwausy8g2h	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5a00301flt3vt4008x	cmsrj14g900dzyke3b32lu26x	cmsreghru00b814mr3c0h96ow	1	15:00	16:00	\N	2026-08-13 14:21:52.131	2026-08-13 14:21:52.131
cmsrlwyp20163f5cw0br0udgz	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5a00301flt3vt4008x	cmsrj14g900dzyke3b32lu26x	cmsreghru00b814mr3c0h96ow	1	16:00	17:00	\N	2026-08-13 14:21:52.166	2026-08-13 14:21:52.166
cmsrlwyq50165f5cwv3cy2w6c	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5a00301flt3vt4008x	cmsrj14g900dzyke3b32lu26x	cmsreghru00b814mr3c0h96ow	1	17:00	18:00	\N	2026-08-13 14:21:52.205	2026-08-13 14:21:52.205
cmsrlwyrf0167f5cw70dh7q6m	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5a00301flt3vt4008x	cmsrj14g900dzyke3b32lu26x	cmsreghru00b814mr3c0h96ow	3	14:00	15:00	\N	2026-08-13 14:21:52.252	2026-08-13 14:21:52.252
cmsrlwysj0169f5cw5ot6d1os	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5a00301flt3vt4008x	cmsrj14g900dzyke3b32lu26x	cmsreghru00b814mr3c0h96ow	3	15:00	16:00	\N	2026-08-13 14:21:52.291	2026-08-13 14:21:52.291
cmsrlwytu016bf5cwenupkbrw	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5p00321flt3zrjfasf	cmsrj14dj00dsyke3a1k9ayme	cmsrehjc100ba14mrovx3brlq	2	08:00	09:00	\N	2026-08-13 14:21:52.339	2026-08-13 14:21:52.339
cmsrlwyuy016df5cwssf6107k	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5p00321flt3zrjfasf	cmsrj14dj00dsyke3a1k9ayme	cmsrehjc100ba14mrovx3brlq	2	09:00	10:00	\N	2026-08-13 14:21:52.378	2026-08-13 14:21:52.378
cmsrlwyvq016ff5cwu43z4y32	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5p00321flt3zrjfasf	cmsrj14dj00dsyke3a1k9ayme	cmsrehjc100ba14mrovx3brlq	2	10:00	11:00	\N	2026-08-13 14:21:52.406	2026-08-13 14:21:52.406
cmsrlwywl016hf5cwbitqp2p1	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5p00321flt3zrjfasf	cmsrj14dj00dsyke3a1k9ayme	cmsrehjc100ba14mrovx3brlq	2	11:00	12:00	\N	2026-08-13 14:21:52.437	2026-08-13 14:21:52.437
cmsrlwyxz016jf5cwf1o3jrse	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5p00321flt3zrjfasf	cmsrj14dj00dsyke3a1k9ayme	cmsrehjc100ba14mrovx3brlq	4	08:00	09:00	\N	2026-08-13 14:21:52.487	2026-08-13 14:21:52.487
cmsrlwyzb016lf5cw65ulzzjv	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo5p00321flt3zrjfasf	cmsrj14dj00dsyke3a1k9ayme	cmsrehjc100ba14mrovx3brlq	4	09:00	10:00	\N	2026-08-13 14:21:52.536	2026-08-13 14:21:52.536
cmsrlwz0f016nf5cwlhmljk0h	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	cmsreghru00b814mr3c0h96ow	1	08:00	10:00	\N	2026-08-13 14:21:52.576	2026-08-13 14:21:52.576
cmsrlwz1g016pf5cwxv4ctto8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	cmsreghru00b814mr3c0h96ow	1	10:00	12:00	\N	2026-08-13 14:21:52.612	2026-08-13 14:21:52.612
cmsrlwz2b016rf5cwfkfwfgnv	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	cmsreghru00b814mr3c0h96ow	1	12:00	14:00	\N	2026-08-13 14:21:52.643	2026-08-13 14:21:52.643
cmsrlwz38016tf5cwomq4d55s	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	cmsreghru00b814mr3c0h96ow	2	12:00	14:00	\N	2026-08-13 14:21:52.677	2026-08-13 14:21:52.677
cmsrlwz45016vf5cwjv2jmpbn	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsrehjc100ba14mrovx3brlq	1	14:00	16:00	\N	2026-08-13 14:21:52.709	2026-08-13 14:21:52.709
cmsrlwz65016zf5cw7jf8iq7d	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	1	08:00	10:00	\N	2026-08-13 14:21:52.781	2026-08-13 14:21:52.781
cmsrlwz6z0171f5cwzkaudzjp	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	1	10:00	12:00	\N	2026-08-13 14:21:52.811	2026-08-13 14:21:52.811
cmsrlwz890173f5cwovnsir5z	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	1	12:00	14:00	\N	2026-08-13 14:21:52.857	2026-08-13 14:21:52.857
cmsrlwz9a0175f5cwhfy6p03q	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	\N	2	08:00	10:00	\N	2026-08-13 14:21:52.894	2026-08-13 14:21:52.894
cmsrlwzaa0177f5cwkcp82pvp	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	1	14:00	16:00	\N	2026-08-13 14:21:52.931	2026-08-13 14:21:52.931
cmsrlwzb90179f5cwnog2nab9	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	1	16:00	18:00	\N	2026-08-13 14:21:52.965	2026-08-13 14:21:52.965
cmsrlwzc8017bf5cwusoio1q6	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	2	10:00	12:00	\N	2026-08-13 14:21:53.001	2026-08-13 14:21:53.001
cmsrlwzd2017df5cwt35ed77p	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	cmsrehjc100ba14mrovx3brlq	2	12:00	14:00	\N	2026-08-13 14:21:53.03	2026-08-13 14:21:53.03
cmsrlwze1017ff5cwk0964qvj	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsreghru00b814mr3c0h96ow	2	14:00	16:00	\N	2026-08-13 14:21:53.065	2026-08-13 14:21:53.065
cmsrlwzfp017hf5cwdbyp4lof	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsreghru00b814mr3c0h96ow	2	16:00	18:00	\N	2026-08-13 14:21:53.125	2026-08-13 14:21:53.125
cmsrlwzhm017jf5cwmbyxmalf	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5a00301flt3vt4008x	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	2	14:00	15:00	\N	2026-08-13 14:21:53.194	2026-08-13 14:21:53.194
cmsrlwzoy017vf5cw8uhy2yx9	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	cmsreghru00b814mr3c0h96ow	3	10:00	11:00	\N	2026-08-13 14:21:53.458	2026-08-13 14:21:53.458
cmsrlwzsn0183f5cw3q0tkf8m	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5a00301flt3vt4008x	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	3	10:00	11:00	\N	2026-08-13 14:21:53.591	2026-08-13 14:21:53.591
cmsrlwzud0187f5cwp7y0vfwz	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	3	12:00	13:00	\N	2026-08-13 14:21:53.654	2026-08-13 14:21:53.654
cmsrlwzyn018ff5cwisdzr7s4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	\N	2	08:00	09:00	\N	2026-08-13 14:21:53.808	2026-08-13 14:21:53.808
cmsrlx05n018tf5cwd9vdfvi5	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	1	09:00	10:00	\N	2026-08-13 14:21:54.059	2026-08-13 14:21:54.059
cmsrlx0d10199f5cw8bgl02q8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	1	17:00	18:00	\N	2026-08-13 14:21:54.326	2026-08-13 14:21:54.326
cmsrlx0h7019hf5cwh6de3579	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	2	17:00	18:00	\N	2026-08-13 14:21:54.475	2026-08-13 14:21:54.475
cmsrlx0ke019nf5cwhmej35g6	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	3	12:00	13:00	\N	2026-08-13 14:21:54.59	2026-08-13 14:21:54.59
cmsrlx0wy01a9f5cwgjuxnhs9	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	1	09:00	10:00	\N	2026-08-13 14:21:55.042	2026-08-13 14:21:55.042
cmsrlx11301ahf5cwng6pjaiy	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	1	10:00	11:00	\N	2026-08-13 14:21:55.191	2026-08-13 14:21:55.191
cmsrlx15a01apf5cwis6hgdr7	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	3	11:00	12:00	\N	2026-08-13 14:21:55.342	2026-08-13 14:21:55.342
cmsrlx18201atf5cwsklvetgv	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	3	09:00	10:00	\N	2026-08-13 14:21:55.443	2026-08-13 14:21:55.443
cmsrlx1ae01axf5cwtf8mby8u	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsrehjc100ba14mrovx3brlq	4	10:00	11:00	\N	2026-08-13 14:21:55.527	2026-08-13 14:21:55.527
cmsrlx1co01b1f5cw9q0hl0ct	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	3	08:00	09:00	\N	2026-08-13 14:21:55.609	2026-08-13 14:21:55.609
cmsrlx1i801b9f5cwbcyb565k	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	1	08:00	09:00	\N	2026-08-13 14:21:55.808	2026-08-13 14:21:55.808
cmsrlx1l201bff5cw44tl5rvz	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	4	12:00	12:30	\N	2026-08-13 14:21:55.91	2026-08-13 14:21:55.91
cmsrlwzjz017nf5cwqadj652y	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5a00301flt3vt4008x	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	3	12:00	13:00	\N	2026-08-13 14:21:53.279	2026-08-13 14:26:50.677
cmsrlwzlh017pf5cwxyz8kygv	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsreghru00b814mr3c0h96ow	3	08:00	09:00	\N	2026-08-13 14:21:53.333	2026-08-13 14:21:53.333
cmsrlwzqr017zf5cwnrr7h4cb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5a00301flt3vt4008x	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	3	08:00	09:00	\N	2026-08-13 14:21:53.523	2026-08-13 14:21:53.523
cmsrlwztl0185f5cw4lkfnrs4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsrehjc100ba14mrovx3brlq	3	11:00	12:00	\N	2026-08-13 14:21:53.625	2026-08-13 14:21:53.625
cmsrlwzzo018hf5cwpdzxvqz4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	\N	2	09:00	10:00	\N	2026-08-13 14:21:53.844	2026-08-13 14:21:53.844
cmsrlx03r018pf5cww1nejcqj	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	\N	3	09:00	10:00	\N	2026-08-13 14:21:53.992	2026-08-13 14:21:53.992
cmsrlx07h018xf5cw7scumiwn	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	1	10:00	11:00	\N	2026-08-13 14:21:54.125	2026-08-13 14:21:54.125
cmsrlx09e0191f5cwtlwikqqs	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	2	12:00	13:00	\N	2026-08-13 14:21:54.194	2026-08-13 14:21:54.194
cmsrlx0b70195f5cw036janll	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	1	13:00	14:00	\N	2026-08-13 14:21:54.259	2026-08-13 14:21:54.259
cmsrlx0ew019df5cwyapig0vx	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	2	15:00	16:00	\N	2026-08-13 14:21:54.392	2026-08-13 14:21:54.392
cmsrlx0ji019lf5cwntq5vvky	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	\N	3	11:00	12:00	\N	2026-08-13 14:21:54.559	2026-08-13 14:21:54.559
cmsrlx0o4019tf5cwul3neopi	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	\N	4	09:00	10:00	\N	2026-08-13 14:21:54.725	2026-08-13 14:21:54.725
cmsrlx0st01a3f5cw5x14dqhc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	3	10:00	11:00	\N	2026-08-13 14:21:54.893	2026-08-13 14:21:54.893
cmsrlx0w101a7f5cw4w0cswmm	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	\N	1	08:00	09:00	\N	2026-08-13 14:21:55.009	2026-08-13 14:21:55.009
cmsrlx10301aff5cwl1kwyw29	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	2	14:00	15:00	\N	2026-08-13 14:21:55.156	2026-08-13 14:21:55.156
cmsrlx12101ajf5cwyptzhd8h	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	1	11:00	12:00	\N	2026-08-13 14:21:55.225	2026-08-13 14:21:55.225
cmsrlx16o01arf5cw73nse46t	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	3	12:00	13:00	\N	2026-08-13 14:21:55.392	2026-08-13 14:21:55.392
cmsrlx1bq01azf5cwwj6vcr7h	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	\N	2	15:00	16:00	\N	2026-08-13 14:21:55.574	2026-08-13 14:21:55.574
cmsrlx1e201b3f5cwr11u9uzu	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	3	16:00	17:00	\N	2026-08-13 14:21:55.658	2026-08-13 14:21:55.658
cmsrlx1j201bbf5cwdwg1q2qr	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	1	09:00	10:00	\N	2026-08-13 14:21:55.838	2026-08-13 14:21:55.838
cmsrlx1nv01bjf5cwr5b3dvlt	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	\N	4	08:00	08:30	\N	2026-08-13 14:21:56.011	2026-08-13 14:21:56.011
cmsrlwzj0017lf5cw62lziyns	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo5a00301flt3vt4008x	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	5	11:00	12:00	\N	2026-08-13 14:21:53.244	2026-08-13 14:26:22.492
cmsrlwzpx017xf5cwdc09kvvu	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	cmsreghru00b814mr3c0h96ow	3	11:00	12:00	\N	2026-08-13 14:21:53.493	2026-08-13 14:21:53.493
cmsrlwzro0181f5cw3hh2b39t	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo5a00301flt3vt4008x	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	3	09:00	10:00	\N	2026-08-13 14:21:53.557	2026-08-13 14:21:53.557
cmsrlwzwv018bf5cwqxqbm8zc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	cmsrehjc100ba14mrovx3brlq	3	14:00	15:00	\N	2026-08-13 14:21:53.743	2026-08-13 14:21:53.743
cmsrlx00r018jf5cw9ywv022w	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	\N	2	10:00	11:00	\N	2026-08-13 14:21:53.884	2026-08-13 14:21:53.884
cmsrlx02u018nf5cwkuua2ked	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	\N	3	08:00	09:00	\N	2026-08-13 14:21:53.959	2026-08-13 14:21:53.959
cmsrlx04p018rf5cwfr0rim4h	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	1	08:00	09:00	\N	2026-08-13 14:21:54.026	2026-08-13 14:21:54.026
cmsrlx06f018vf5cw5ovlka57	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	2	14:00	15:00	\N	2026-08-13 14:21:54.087	2026-08-13 14:21:54.087
cmsrlx0a90193f5cw2eorrbkg	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	\N	1	12:00	13:00	\N	2026-08-13 14:21:54.225	2026-08-13 14:21:54.225
cmsrlx0c30197f5cws2uglarr	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	1	16:00	17:00	\N	2026-08-13 14:21:54.292	2026-08-13 14:21:54.292
cmsrlx0fv019ff5cwt33idgyx	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	2	16:00	17:00	\N	2026-08-13 14:21:54.427	2026-08-13 14:21:54.427
cmsrlx0ms019rf5cwln87nthx	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	\N	4	08:00	09:00	\N	2026-08-13 14:21:54.676	2026-08-13 14:21:54.676
cmsrlx0p1019vf5cwad55kcd0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	2	08:00	09:00	\N	2026-08-13 14:21:54.757	2026-08-13 14:21:54.757
cmsrlx0qx019zf5cwfwcz7cde	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	3	09:00	10:00	\N	2026-08-13 14:21:54.826	2026-08-13 14:21:54.826
cmsrlx0xy01abf5cwnbwu4nta	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	2	11:00	12:00	\N	2026-08-13 14:21:55.078	2026-08-13 14:21:55.078
cmsrlx13v01anf5cwz6t2p3uw	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	3	10:00	11:00	\N	2026-08-13 14:21:55.291	2026-08-13 14:21:55.291
cmsrlx1fh01b5f5cwa6em4ulc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	3	17:00	18:00	\N	2026-08-13 14:21:55.709	2026-08-13 14:21:55.709
cmsrlx1k301bdf5cwmvjb9bbt	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	1	13:00	14:00	\N	2026-08-13 14:21:55.875	2026-08-13 14:21:55.875
cmsrlx1me01bhf5cw2zod6qzm	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	4	12:30	13:00	\N	2026-08-13 14:21:55.958	2026-08-13 14:21:55.958
cmsrlwzmm017rf5cwev4mxu9y	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6z00381flt759c1q81	cmsrlkp4f0101f5cwe662quej	cmsrehjc100ba14mrovx3brlq	5	10:00	11:00	\N	2026-08-13 14:21:53.375	2026-08-13 14:26:01.977
cmsrlwznk017tf5cwdsobg128	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	3	09:00	10:00	\N	2026-08-13 14:21:53.409	2026-08-13 14:21:53.409
cmsrlwzvg0189f5cwdceplf98	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	cmsreghru00b814mr3c0h96ow	3	13:00	14:00	\N	2026-08-13 14:21:53.692	2026-08-13 14:21:53.692
cmsrlwzxr018df5cwl372k4d8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	cmsrehjc100ba14mrovx3brlq	3	15:00	16:00	\N	2026-08-13 14:21:53.775	2026-08-13 14:21:53.775
cmsrlx01x018lf5cwooqqluv5	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo5p00321flt3zrjfasf	cmsrlkov600zdf5cwkau0vw7b	\N	2	11:00	12:00	\N	2026-08-13 14:21:53.926	2026-08-13 14:21:53.926
cmsrlx08i018zf5cwa1wuibtb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	1	11:00	12:00	\N	2026-08-13 14:21:54.162	2026-08-13 14:21:54.162
cmsrlx0dy019bf5cwd91e7jsy	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkzgf400edf5cw084z1s5c	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	2	13:00	14:00	\N	2026-08-13 14:21:54.359	2026-08-13 14:21:54.359
cmsrlx0i1019jf5cw46ikyud1	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	\N	2	10:00	11:00	\N	2026-08-13 14:21:54.505	2026-08-13 14:21:54.505
cmsrlx0ld019pf5cw1s5d62ha	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo5p00321flt3zrjfasf	cmsrlkoxw00zif5cwkt0dejzx	cmsrehjc100ba14mrovx3brlq	3	13:00	14:00	\N	2026-08-13 14:21:54.625	2026-08-13 14:21:54.625
cmsrlx0pw019xf5cw6v4dofcf	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6700341fltrezp3w77	cmsrj149u00dcyke3vx8nxlmo	\N	3	08:00	09:00	\N	2026-08-13 14:21:54.788	2026-08-13 14:21:54.788
cmsrlx0ru01a1f5cw5886hfl0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	2	09:00	10:00	\N	2026-08-13 14:21:54.858	2026-08-13 14:21:54.858
cmsrlx0ug01a5f5cw450zxcc8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	3	14:00	15:00	\N	2026-08-13 14:21:54.952	2026-08-13 14:21:54.952
cmsrlx0yz01adf5cwliq108fb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	2	12:00	13:00	\N	2026-08-13 14:21:55.115	2026-08-13 14:21:55.115
cmsrlx12t01alf5cwgbkzgocx	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxz8i00eaf5cwfxmg1n5v	cmskwlo81003c1flt1tvosri0	cmsrlkp2800zwf5cwaoqhhk3q	\N	1	12:00	13:00	\N	2026-08-13 14:21:55.254	2026-08-13 14:21:55.254
cmsrlx19f01avf5cwrcpvgv1d	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	\N	3	13:00	14:00	\N	2026-08-13 14:21:55.492	2026-08-13 14:21:55.492
cmsrlx1gw01b7f5cw4rm31kn7	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkxcc200e7f5cw7pmazkyb	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	cmsrehjc100ba14mrovx3brlq	4	11:00	12:00	\N	2026-08-13 14:21:55.761	2026-08-13 14:21:55.761
cmsrlx1p701blf5cwi40lovme	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl0wfp00egf5cwfx7zou4k	cmskwlo7l003a1flt94lktm48	cmsrlkp4f0101f5cwe662quej	\N	4	08:30	09:00	\N	2026-08-13 14:21:56.06	2026-08-13 14:21:56.06
cmsrlwz56016xf5cwa69jstsw	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrl1bt500ejf5cwtn904918	cmskwlo6n00361fltvj84yo1p	cmsrj148q00d8yke3wghicsks	cmsrehjc100ba14mrovx3brlq	5	08:00	10:00	\N	2026-08-13 14:21:52.746	2026-08-13 14:25:50.672
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.users (id, "schoolId", email, password, role, "isActive", "createdAt", "updatedAt", "employeeId", "lastLoginAt") FROM stdin;
cmshi6r190004kwhymjfpie0w	cms9amf4v00028dv2ukwnqwnv	admin@boti.test	$2a$10$9uhZX7LvVY3hH3VEoAm04OCvjTgw7zJIcXD7f7psNlMmj6kGD6jre	admin	t	2026-08-06 12:39:48.573	2026-08-13 16:10:45.829	\N	2026-08-13 15:35:38.351
cms9amfdt00068dv2h8tg7x08	cms9amf4v00028dv2ukwnqwnv	admin@test.com	$2a$10$qlawwobocmwOCi5mZruVjeuISyTSqeiiG01c5LuBA3tPt4zMEEnnu	admin	t	2026-07-31 18:45:53.633	2026-08-06 12:13:21.995	\N	\N
cmsoz3zck00gtkwwuwo3gu1h8	cms9amf4v00028dv2ukwnqwnv	techer1@gmail.com	$2a$10$CJMJv/rf8q1M.wXZpI70wuh.Y0bAeN9P9n/CayXOI3hwCPTvvFbP.	parent	t	2026-08-11 18:07:56.085	2026-08-12 18:05:14.234	\N	2026-08-12 18:05:14.233
\.


--
-- Data for Name: parents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.parents (id, "userId", "createdAt", "updatedAt", address, email, "firstName", "lastName", phone, "schoolId") FROM stdin;
cmsrjx37a00r6yke3lvczd4d3	\N	2026-08-13 13:25:58.774	2026-08-13 13:25:58.774	sbata	anass@gmail.com	anass	barik	1234567890	cms9amf4v00028dv2ukwnqwnv
cmsrkien200zsyke3riw9r95z	\N	2026-08-13 13:42:33.374	2026-08-13 13:42:33.374	\N	jalil.benjelloun@exemple.ma	Jalil	BENJELLOUN	0662100110	cms9amf4v00028dv2ukwnqwnv
cmsrkt3pf006ff5cwdty663qv	\N	2026-08-13 13:50:52.42	2026-08-13 13:50:52.42	\N	karim.boukhris@exemple.ma	Karim	BOUKHRIS	0662100102	cms9amf4v00028dv2ukwnqwnv
cmsrkt3rn006zf5cwh5bvksrq	\N	2026-08-13 13:50:52.5	2026-08-13 13:50:52.5	\N	sanaa.elfassi@exemple.ma	Sanaa	EL FASSI	0662100103	cms9amf4v00028dv2ukwnqwnv
cmsrkt3sx007af5cw3cn47sb7	\N	2026-08-13 13:50:52.545	2026-08-13 13:50:52.545	\N	mehdi.ouazzani@exemple.ma	Mehdi	OUAZZANI	0662100104	cms9amf4v00028dv2ukwnqwnv
cmsrkt3v7007uf5cwbgqnblt7	\N	2026-08-13 13:50:52.627	2026-08-13 13:50:52.627	\N	hafsa.sekkat@exemple.ma	Hafsa	SEKKAT	0662100105	cms9amf4v00028dv2ukwnqwnv
cmsrkt3wm0085f5cwyk4mf2ee	\N	2026-08-13 13:50:52.679	2026-08-13 13:50:52.679	\N	anas.kettani@exemple.ma	Anas	KETTANI	0662100106	cms9amf4v00028dv2ukwnqwnv
cmsrkt3yw008pf5cwrea78sgp	\N	2026-08-13 13:50:52.76	2026-08-13 13:50:52.76	\N	latifa.belkadi@exemple.ma	Latifa	BELKADI	0662100107	cms9amf4v00028dv2ukwnqwnv
cmsrkt3zs0090f5cwr1kfb27n	\N	2026-08-13 13:50:52.792	2026-08-13 13:50:52.792	\N	tarik.hajji@exemple.ma	Tarik	HAJJI	0662100108	cms9amf4v00028dv2ukwnqwnv
cmsrkt41s009kf5cwqrunytxj	\N	2026-08-13 13:50:52.864	2026-08-13 13:50:52.864	\N	samira.naciri@exemple.ma	Samira	NACIRI	0662100109	cms9amf4v00028dv2ukwnqwnv
cmsrkt42q009vf5cwxi1i7h5w	\N	2026-08-13 13:50:52.898	2026-08-13 13:50:52.898	\N	meriem.zouhir@exemple.ma	Meriem	ZOUHIR	0662100101	cms9amf4v00028dv2ukwnqwnv
\.


--
-- Data for Name: students; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.students (id, "schoolId", "parentId", "firstName", "lastName", "dateOfBirth", "masarCode", gender, photo, "createdAt", "updatedAt", "archiveReason", "archivedAt", status, "firstNameAr", "lastNameAr", "birthPlace", matricule, cin, email, phone, address, quartier, "previousSchool", "inscriptionDate", "entryDate") FROM stdin;
cmsrjx37j00r8yke35cbemu6h	cms9amf4v00028dv2ukwnqwnv	cmsrjx37a00r6yke3lvczd4d3	ilham	barik	2024-01-01 00:00:00	\N	F	\N	2026-08-13 13:25:58.784	2026-08-13 13:25:58.784	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkien700zuyke3amvyuaur	cms9amf4v00028dv2ukwnqwnv	cmsrkien200zsyke3riw9r95z	Reda	BENJELLOUN	2019-10-16 00:00:00	\N	M	\N	2026-08-13 13:42:33.379	2026-08-13 13:42:33.379	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkkc1g012syke3ivzdl6fw	cms9amf4v00028dv2ukwnqwnv	cmsrkien200zsyke3riw9r95z	Nour	BENJELLOUN	2019-10-16 00:00:00	\N	F	\N	2026-08-13 13:44:03.316	2026-08-13 13:44:03.316	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3pl006hf5cwdq05hcrr	cms9amf4v00028dv2ukwnqwnv	cmsrkt3pf006ff5cwdty663qv	Lina	BOUKHRIS	2023-01-22 00:00:00	\N	F	\N	2026-08-13 13:50:52.425	2026-08-13 13:50:52.425	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3qn006qf5cws2cy6dm5	cms9amf4v00028dv2ukwnqwnv	cmsrkt3pf006ff5cwdty663qv	Adam	BOUKHRIS	2023-01-22 00:00:00	\N	M	\N	2026-08-13 13:50:52.463	2026-08-13 13:50:52.463	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3rs0071f5cwgkrohmn3	cms9amf4v00028dv2ukwnqwnv	cmsrkt3rn006zf5cwh5bvksrq	Rayan	EL FASSI	2022-06-09 00:00:00	\N	M	\N	2026-08-13 13:50:52.504	2026-08-13 13:50:52.504	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3t2007cf5cw6gtsqk6z	cms9amf4v00028dv2ukwnqwnv	cmsrkt3sx007af5cw3cn47sb7	Ilyas	OUAZZANI	2022-04-18 00:00:00	\N	M	\N	2026-08-13 13:50:52.55	2026-08-13 13:50:52.55	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3ua007lf5cwui13dky2	cms9amf4v00028dv2ukwnqwnv	cmsrkt3sx007af5cw3cn47sb7	Sarah	OUAZZANI	2022-04-18 00:00:00	\N	F	\N	2026-08-13 13:50:52.594	2026-08-13 13:50:52.594	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3va007wf5cwg75bx2id	cms9amf4v00028dv2ukwnqwnv	cmsrkt3v7007uf5cwbgqnblt7	Yassine	SEKKAT	2021-09-30 00:00:00	\N	M	\N	2026-08-13 13:50:52.63	2026-08-13 13:50:52.63	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3wr0087f5cws63to8k3	cms9amf4v00028dv2ukwnqwnv	cmsrkt3wm0085f5cwyk4mf2ee	Zakaria	KETTANI	2021-11-05 00:00:00	\N	M	\N	2026-08-13 13:50:52.683	2026-08-13 13:50:52.683	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3xz008gf5cwp9i98cbb	cms9amf4v00028dv2ukwnqwnv	cmsrkt3wm0085f5cwyk4mf2ee	Malak	KETTANI	2021-11-05 00:00:00	\N	F	\N	2026-08-13 13:50:52.727	2026-08-13 13:50:52.727	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3yz008rf5cwxc9zfiic	cms9amf4v00028dv2ukwnqwnv	cmsrkt3yw008pf5cwrea78sgp	Amine	BELKADI	2020-05-12 00:00:00	\N	M	\N	2026-08-13 13:50:52.763	2026-08-13 13:50:52.763	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt3zv0092f5cwhrsjo9vj	cms9amf4v00028dv2ukwnqwnv	cmsrkt3zs0090f5cwr1kfb27n	Walid	HAJJI	2020-02-27 00:00:00	\N	M	\N	2026-08-13 13:50:52.795	2026-08-13 13:50:52.795	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt40q009bf5cw92nsquw7	cms9amf4v00028dv2ukwnqwnv	cmsrkt3zs0090f5cwr1kfb27n	Ines	HAJJI	2020-02-27 00:00:00	\N	F	\N	2026-08-13 13:50:52.826	2026-08-13 13:50:52.826	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt41v009mf5cw40op2nti	cms9amf4v00028dv2ukwnqwnv	cmsrkt41s009kf5cwqrunytxj	Sofia	NACIRI	2019-08-03 00:00:00	\N	F	\N	2026-08-13 13:50:52.868	2026-08-13 13:50:52.868	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkt42t009xf5cwi87hp2gs	cms9amf4v00028dv2ukwnqwnv	cmsrkt42q009vf5cwxi1i7h5w	Aya	ZOUHIR	2023-03-14 00:00:00	\N	F	\N	2026-08-13 13:50:52.902	2026-08-13 13:50:52.902	\N	\N	active	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
cmsrkugwv00bof5cwfdje8bj2	cms9amf4v00028dv2ukwnqwnv	\N	ZZ-DEPART-DEBITEUR	PARTANT	2018-05-04 00:00:00	\N	M	\N	2026-08-13 13:51:56.192	2026-08-13 13:51:56.821	Départ — ZZ-DEPART déménagement	2026-08-13 13:51:56.82	archived	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
\.


--
-- Data for Name: enrollments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.enrollments (id, "studentId", "classId", "academicYearId", status, "createdAt", "updatedAt", "levelId", "schoolId") FROM stdin;
cmsrkugwx00bqf5cwq5ru7sx8	cmsrkugwv00bof5cwfdje8bj2	\N	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:51:56.194	2026-08-13 13:51:56.194	cmsrkugne00awf5cwk6hqwb86	cms9amf4v00028dv2ukwnqwnv
cmsrkt3pr006lf5cwmxe74382	cmsrkt3pl006hf5cwdq05hcrr	cmsrkxcc200e7f5cw7pmazkyb	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.431	2026-08-13 13:54:10.229	cmsreivmh00be14mrhqbtir6a	cms9amf4v00028dv2ukwnqwnv
cmsrkt3qr006uf5cw3peud3rg	cmsrkt3qn006qf5cws2cy6dm5	cmsrkxcc200e7f5cw7pmazkyb	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.467	2026-08-13 13:54:10.229	cmsreivmh00be14mrhqbtir6a	cms9amf4v00028dv2ukwnqwnv
cmsrkt42x00a1f5cwrhyyc2mq	cmsrkt42t009xf5cwi87hp2gs	cmsrkxcc200e7f5cw7pmazkyb	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.905	2026-08-13 13:54:10.229	cmsreivmh00be14mrhqbtir6a	cms9amf4v00028dv2ukwnqwnv
cmsrkt3rw0075f5cwftojdypf	cmsrkt3rs0071f5cwgkrohmn3	cmsrkxz8i00eaf5cwfxmg1n5v	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.508	2026-08-13 13:54:39.91	cmsrej8e300bg14mr9ebfe6c5	cms9amf4v00028dv2ukwnqwnv
cmsrkt3t6007gf5cw6k7sa4s3	cmsrkt3t2007cf5cw6gtsqk6z	cmsrkxz8i00eaf5cwfxmg1n5v	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.554	2026-08-13 13:54:39.91	cmsrej8e300bg14mr9ebfe6c5	cms9amf4v00028dv2ukwnqwnv
cmsrkt3ue007pf5cwuaznslmq	cmsrkt3ua007lf5cwui13dky2	cmsrkxz8i00eaf5cwfxmg1n5v	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.599	2026-08-13 13:54:39.91	cmsrej8e300bg14mr9ebfe6c5	cms9amf4v00028dv2ukwnqwnv
cmsrkt3ve0080f5cwl16dbdsl	cmsrkt3va007wf5cwg75bx2id	cmsrkzgf400edf5cw084z1s5c	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.635	2026-08-13 13:55:48.834	cmsrejpa100bi14mr63n349g5	cms9amf4v00028dv2ukwnqwnv
cmsrkt3wv008bf5cwymjeh55h	cmsrkt3wr0087f5cws63to8k3	cmsrkzgf400edf5cw084z1s5c	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.687	2026-08-13 13:55:48.834	cmsrejpa100bi14mr63n349g5	cms9amf4v00028dv2ukwnqwnv
cmsrkt3y3008kf5cwq33l5v9w	cmsrkt3xz008gf5cwp9i98cbb	cmsrkzgf400edf5cw084z1s5c	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.731	2026-08-13 13:55:48.834	cmsrejpa100bi14mr63n349g5	cms9amf4v00028dv2ukwnqwnv
cmsrjx37u00rcyke3ma5tafv0	cmsrjx37j00r8yke35cbemu6h	cmsrl0wfp00egf5cwfx7zou4k	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:25:58.795	2026-08-13 13:56:56.249	cmsrek4hw00bk14mr5jk76k9m	cms9amf4v00028dv2ukwnqwnv
cmsrkt3z3008vf5cweyzii5bn	cmsrkt3yz008rf5cwxc9zfiic	cmsrl0wfp00egf5cwfx7zou4k	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.768	2026-08-13 13:56:56.249	cmsrek4hw00bk14mr5jk76k9m	cms9amf4v00028dv2ukwnqwnv
cmsrkt4000096f5cww520y9k4	cmsrkt3zv0092f5cwhrsjo9vj	cmsrl0wfp00egf5cwfx7zou4k	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.8	2026-08-13 13:56:56.249	cmsrek4hw00bk14mr5jk76k9m	cms9amf4v00028dv2ukwnqwnv
cmsrkt40t009ff5cw5q6ptcni	cmsrkt40q009bf5cw92nsquw7	cmsrl0wfp00egf5cwfx7zou4k	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.829	2026-08-13 13:56:56.249	cmsrek4hw00bk14mr5jk76k9m	cms9amf4v00028dv2ukwnqwnv
cmsrkienb00zyyke3p2029y4q	cmsrkien700zuyke3amvyuaur	cmsrl1bt500ejf5cwtn904918	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:42:33.384	2026-08-13 13:57:16.173	cmsrekmcw00bm14mr4rv7t04c	cms9amf4v00028dv2ukwnqwnv
cmsrkkc1p012wyke3hkxd5hsq	cmsrkkc1g012syke3ivzdl6fw	cmsrl1bt500ejf5cwtn904918	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:44:03.325	2026-08-13 13:57:16.173	cmsrekmcw00bm14mr4rv7t04c	cms9amf4v00028dv2ukwnqwnv
cmsrkt41z009qf5cw841ke4le	cmsrkt41v009mf5cw40op2nti	cmsrl1bt500ejf5cwtn904918	cms9cgdpo0001cqws38whhybl	active	2026-08-13 13:50:52.871	2026-08-13 13:57:16.173	cmsrekmcw00bm14mr4rv7t04c	cms9amf4v00028dv2ukwnqwnv
\.


--
-- Data for Name: roll_calls; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roll_calls (id, "schoolId", "academicYearId", "coursId", date, "classId", "classLabel", "uniteLabel", "uniteColorBg", "teacherId", "teacherLabel", weekday, "startTime", "endTime", "expectedCount", "takenById", "takenByLabel", "takenAt", note, "createdAt", "updatedAt") FROM stdin;
cmsri3uvi004syke3wrbzke1e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	\N	2026-09-01 00:00:00	\N	ZZ-ABS Classe A	ZZ-ABS Arabe	#7c3aed	cmsri3u2e0033yke3s9olbemt	ALAMI ZZ-ABS-Nadia	2	08:00	09:00	8	cmshi6r190004kwhymjfpie0w	admin	2026-08-13 12:35:15.677	\N	2026-08-13 12:35:15.342	2026-08-13 12:35:15.678
cmsri5l4900a0yke3fqii2599	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	\N	2026-09-01 00:00:00	\N	ZZ-ABS Classe A	ZZ-ABS Arabe	#7c3aed	cmsri5kez008byke31qz3m4it	ALAMI ZZ-ABS-Nadia	2	08:00	09:00	8	cmshi6r190004kwhymjfpie0w	admin	2026-08-13 12:36:36.292	\N	2026-08-13 12:36:36.009	2026-08-13 12:36:36.293
\.


--
-- Data for Name: attendance_entries; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.attendance_entries (id, "schoolId", "rollCallId", "studentId", "enrollmentId", date, kind, minutes, justified, "justifiedAt", "justifiedById", "justifiedByLabel", "justificationNote", note, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: preinscriptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.preinscriptions (id, "schoolId", "academicYearId", "levelId", "firstName", "lastName", "contactName", "contactPhone", "contactEmail", notes, status, "createdAt", "updatedAt", "appointmentAt", "followupNote", "lastContactedAt", "lostReason") FROM stdin;
\.


--
-- Data for Name: prospects; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prospects (id, "schoolId", "firstName", "lastName", phone, email, address, source, "sourceDetail", "parentId", "createdAt", "updatedAt", note, "archiveReason", "archivedAt") FROM stdin;
cmsrk97ds00usyke37tn4tj2v	cms9amf4v00028dv2ukwnqwnv	Jalil	BENJELLOUN	0662100110	jalil.benjelloun@exemple.ma	\N	reco	\N	cmsrkien200zsyke3riw9r95z	2026-08-13 13:35:24.065	2026-08-13 13:42:33.377	\N	\N	\N
cmsrk976800t8yke37zefepsq	cms9amf4v00028dv2ukwnqwnv	Karim	BOUKHRIS	0662100102	karim.boukhris@exemple.ma	\N	reco	\N	cmsrkt3pf006ff5cwdty663qv	2026-08-13 13:35:23.792	2026-08-13 13:50:52.422	\N	\N	\N
cmsrk977000tfyke3hoy8j2an	cms9amf4v00028dv2ukwnqwnv	Sanaa	EL FASSI	0662100103	sanaa.elfassi@exemple.ma	\N	ig	\N	cmsrkt3rn006zf5cwh5bvksrq	2026-08-13 13:35:23.82	2026-08-13 13:50:52.502	\N	\N	\N
cmsrk977y00tkyke3tin12bwe	cms9amf4v00028dv2ukwnqwnv	Mehdi	OUAZZANI	0662100104	mehdi.ouazzani@exemple.ma	\N	google	\N	cmsrkt3sx007af5cw3cn47sb7	2026-08-13 13:35:23.854	2026-08-13 13:50:52.547	\N	\N	\N
cmsrk978r00tryke3n43jhthj	cms9amf4v00028dv2ukwnqwnv	Hafsa	SEKKAT	0662100105	hafsa.sekkat@exemple.ma	\N	reco	\N	cmsrkt3v7007uf5cwbgqnblt7	2026-08-13 13:35:23.883	2026-08-13 13:50:52.628	\N	\N	\N
cmsrk979s00twyke3lqaykjpb	cms9amf4v00028dv2ukwnqwnv	Anas	KETTANI	0662100106	anas.kettani@exemple.ma	\N	fb	\N	cmsrkt3wm0085f5cwyk4mf2ee	2026-08-13 13:35:23.92	2026-08-13 13:50:52.681	\N	\N	\N
cmsrk97ae00u3yke3pbfdy229	cms9amf4v00028dv2ukwnqwnv	Latifa	BELKADI	0662100107	latifa.belkadi@exemple.ma	\N	preinscription	\N	cmsrkt3yw008pf5cwrea78sgp	2026-08-13 13:35:23.942	2026-08-13 13:50:52.761	\N	\N	\N
cmsrk97bl00uayke3zxzwk77l	cms9amf4v00028dv2ukwnqwnv	Tarik	HAJJI	0662100108	tarik.hajji@exemple.ma	\N	ig	\N	cmsrkt3zs0090f5cwr1kfb27n	2026-08-13 13:35:23.985	2026-08-13 13:50:52.793	\N	\N	\N
cmsrk97ct00ulyke3u0vxzxtb	cms9amf4v00028dv2ukwnqwnv	Samira	NACIRI	0662100109	samira.naciri@exemple.ma	\N	google	\N	cmsrkt41s009kf5cwqrunytxj	2026-08-13 13:35:24.029	2026-08-13 13:50:52.866	\N	\N	\N
cmsrk974p00t3yke3tly99eou	cms9amf4v00028dv2ukwnqwnv	Meriem	ZOUHIR	0662100101	meriem.zouhir@exemple.ma	\N	fb	\N	cmsrkt42q009vf5cwxi1i7h5w	2026-08-13 13:35:23.738	2026-08-13 13:50:52.9	\N	\N	\N
cmsrjryya00niyke3paua19iw	cms9amf4v00028dv2ukwnqwnv	anass	barik	1234567890	anass@gmail.com	sbata	reco	\N	cmsrjx37a00r6yke3lvczd4d3	2026-08-13 13:21:59.986	2026-08-13 13:25:58.779	remise fratrie promise à confirmer	\N	\N
\.


--
-- Data for Name: inscriptions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inscriptions (id, "schoolId", "academicYearId", "levelId", "firstName", "lastName", "dateOfBirth", gender, "masarCode", "contactName", "contactPhone", "contactEmail", notes, status, "preinscriptionId", "studentId", "enrollmentId", "createdAt", "updatedAt", type, address, "birthPlace", "entryDate", "firstNameAr", "frenchLanguage", "inscriptionDate", "lastNameAr", matricule, "previousSchool", "prospectId", "admissionResult", "directionDecision", "rejectionReason", "guardianRelationship") FROM stdin;
cmsrjun2u00o0yke3a3327j3w	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	ilham	barik	2024-01-01 00:00:00	F	\N	barik anass	1234567890	anass@gmail.com	\N	completed	\N	cmsrjx37j00r8yke35cbemu6h	cmsrjx37u00rcyke3ma5tafv0	2026-08-13 13:24:04.566	2026-08-13 13:25:58.799	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0023	\N	cmsrjryya00niyke3paua19iw	admis	\N	\N	\N
cmsrkbpfe00wtyke3qqshboo9	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	Reda	BENJELLOUN	2019-10-16 00:00:00	M	\N	BENJELLOUN Jalil	0662100110	jalil.benjelloun@exemple.ma	\N	completed	\N	cmsrkien700zuyke3amvyuaur	cmsrkienb00zyyke3p2029y4q	2026-08-13 13:37:20.762	2026-08-13 13:42:33.386	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0024	\N	cmsrk97ds00usyke37tn4tj2v	admis	\N	\N	\N
cmsrkbpf500wryke33eucx5q5	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	Nour	BENJELLOUN	2019-10-16 00:00:00	F	\N	BENJELLOUN Jalil	0662100110	jalil.benjelloun@exemple.ma	\N	completed	\N	cmsrkkc1g012syke3ivzdl6fw	cmsrkkc1p012wyke3hkxd5hsq	2026-08-13 13:37:20.753	2026-08-13 13:44:03.327	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0025	\N	cmsrk97ds00usyke37tn4tj2v	admis	\N	\N	\N
cmsrkt2pi003cf5cw1133l6a3	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	Sarah	OUAZZANI	2022-04-18 00:00:00	F	\N	OUAZZANI Mehdi	0662100104	mehdi.ouazzani@exemple.ma	\N	completed	\N	cmsrkt3ua007lf5cwui13dky2	cmsrkt3ue007pf5cwuaznslmq	2026-08-13 13:50:51.126	2026-08-13 13:50:52.6	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0030	\N	cmsrk977y00tkyke3tin12bwe	\N	\N	\N	\N
cmsrkt2sf003qf5cwsoo5fmw6	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	Lina	BOUKHRIS	2023-01-22 00:00:00	F	\N	BOUKHRIS Karim	0662100102	karim.boukhris@exemple.ma	\N	completed	\N	cmsrkt3pl006hf5cwdq05hcrr	cmsrkt3pr006lf5cwmxe74382	2026-08-13 13:50:51.232	2026-08-13 13:50:52.434	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0026	\N	cmsrk976800t8yke37zefepsq	\N	\N	\N	\N
cmsrkt2sa003nf5cwrxrz1e53	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	Adam	BOUKHRIS	2023-01-22 00:00:00	M	\N	BOUKHRIS Karim	0662100102	karim.boukhris@exemple.ma	\N	completed	\N	cmsrkt3qn006qf5cws2cy6dm5	cmsrkt3qr006uf5cw3peud3rg	2026-08-13 13:50:51.226	2026-08-13 13:50:52.469	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0027	\N	cmsrk976800t8yke37zefepsq	\N	\N	\N	\N
cmsrkt2qv003jf5cwutxai7fj	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	Rayan	EL FASSI	2022-06-09 00:00:00	M	\N	EL FASSI Sanaa	0662100103	sanaa.elfassi@exemple.ma	\N	completed	\N	cmsrkt3rs0071f5cwgkrohmn3	cmsrkt3rw0075f5cwftojdypf	2026-08-13 13:50:51.175	2026-08-13 13:50:52.51	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0028	\N	cmsrk977000tfyke3hoy8j2an	\N	\N	\N	\N
cmsrkt2pn003ff5cw6lpgf740	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	Ilyas	OUAZZANI	2022-04-18 00:00:00	M	\N	OUAZZANI Mehdi	0662100104	mehdi.ouazzani@exemple.ma	\N	completed	\N	cmsrkt3t2007cf5cw6gtsqk6z	cmsrkt3t6007gf5cw6k7sa4s3	2026-08-13 13:50:51.132	2026-08-13 13:50:52.556	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0029	\N	cmsrk977y00tkyke3tin12bwe	\N	\N	\N	\N
cmsrkt2o00038f5cw9xuzcirp	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	Yassine	SEKKAT	2021-09-30 00:00:00	M	\N	SEKKAT Hafsa	0662100105	hafsa.sekkat@exemple.ma	\N	completed	\N	cmsrkt3va007wf5cwg75bx2id	cmsrkt3ve0080f5cwl16dbdsl	2026-08-13 13:50:51.073	2026-08-13 13:50:52.636	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0031	\N	cmsrk978r00tryke3n43jhthj	\N	\N	\N	\N
cmsrkt2mo0034f5cwk58qgmpe	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	Zakaria	KETTANI	2021-11-05 00:00:00	M	\N	KETTANI Anas	0662100106	anas.kettani@exemple.ma	\N	completed	\N	cmsrkt3wr0087f5cws63to8k3	cmsrkt3wv008bf5cwymjeh55h	2026-08-13 13:50:51.025	2026-08-13 13:50:52.688	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0032	\N	cmsrk979s00twyke3lqaykjpb	\N	\N	\N	\N
cmsrkt2mh0031f5cw00qpla7u	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	Malak	KETTANI	2021-11-05 00:00:00	F	\N	KETTANI Anas	0662100106	anas.kettani@exemple.ma	\N	completed	\N	cmsrkt3xz008gf5cwp9i98cbb	cmsrkt3y3008kf5cwq33l5v9w	2026-08-13 13:50:51.017	2026-08-13 13:50:52.733	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0033	\N	cmsrk979s00twyke3lqaykjpb	\N	\N	\N	\N
cmsrkt2lc002xf5cwucbltcyj	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	Amine	BELKADI	2020-05-12 00:00:00	M	\N	BELKADI Latifa	0662100107	latifa.belkadi@exemple.ma	\N	completed	\N	cmsrkt3yz008rf5cwxc9zfiic	cmsrkt3z3008vf5cweyzii5bn	2026-08-13 13:50:50.977	2026-08-13 13:50:52.769	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0034	\N	cmsrk97ae00u3yke3pbfdy229	\N	\N	\N	\N
cmsrkt2k2002tf5cw2oi628jn	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	Walid	HAJJI	2020-02-27 00:00:00	M	\N	HAJJI Tarik	0662100108	tarik.hajji@exemple.ma	\N	completed	\N	cmsrkt3zv0092f5cwhrsjo9vj	cmsrkt4000096f5cww520y9k4	2026-08-13 13:50:50.93	2026-08-13 13:50:52.802	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0035	\N	cmsrk97bl00uayke3zxzwk77l	\N	\N	\N	\N
cmsrkt2jw002qf5cwcyvcyz02	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	Ines	HAJJI	2020-02-27 00:00:00	F	\N	HAJJI Tarik	0662100108	tarik.hajji@exemple.ma	\N	completed	\N	cmsrkt40q009bf5cw92nsquw7	cmsrkt40t009ff5cw5q6ptcni	2026-08-13 13:50:50.924	2026-08-13 13:50:52.831	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0036	\N	cmsrk97bl00uayke3zxzwk77l	\N	\N	\N	\N
cmsrkt2i5002mf5cwwf8sx6u7	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	Sofia	NACIRI	2019-08-03 00:00:00	F	\N	NACIRI Samira	0662100109	samira.naciri@exemple.ma	\N	completed	\N	cmsrkt41v009mf5cw40op2nti	cmsrkt41z009qf5cw841ke4le	2026-08-13 13:50:50.861	2026-08-13 13:50:52.873	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0037	\N	cmsrk97ct00ulyke3u0vxzxtb	\N	\N	\N	\N
cmsrkpray013wyke3um49wolc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	Aya	ZOUHIR	2023-03-14 00:00:00	F	\N	ZOUHIR Meriem	0662100101	\N	\N	completed	\N	cmsrkt42t009xf5cwi87hp2gs	cmsrkt42x00a1f5cwrhyyc2mq	2026-08-13 13:48:16.378	2026-08-13 13:50:52.907	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0038	\N	cmsrk974p00t3yke3tly99eou	\N	\N	\N	\N
cmsrkugu300bcf5cwxcgk4pps	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	ZZ-DEPART-DEBITEUR	PARTANT	2018-05-04 00:00:00	M	\N	\N	\N	\N	\N	completed	\N	cmsrkugwv00bof5cwfdje8bj2	cmsrkugwx00bqf5cwq5ru7sx8	2026-08-13 13:51:56.091	2026-08-13 13:51:56.196	new	\N	\N	\N	\N	f	\N	\N	MAT-2026-0040	\N	\N	\N	\N	\N	\N
cmsrkugzs00btf5cwm0di9p0c	cms9amf4v00028dv2ukwnqwnv	cmsala587000hlqg250f7ytcm	cmsrkugo000axf5cw4hrb81ok	ZZ-DEPART-SOLDE	PARTANT	\N	F	\N	\N	\N	\N	\N	pending_validation	\N	\N	\N	2026-08-13 13:51:56.296	2026-08-13 13:51:56.296	reinscription	\N	\N	\N	\N	f	\N	\N	\N	\N	\N	\N	\N	\N	\N
\.


--
-- Data for Name: avoirs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.avoirs (id, "schoolId", "inscriptionId", number, motif, note, amount, "usedAmount", status, "issuedAt", "createdByUserId", "createdByLabel", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: echeances; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.echeances (id, "schoolId", "inscriptionId", period, label, amount, "paidAmount", status, "createdAt", "updatedAt", kind, "creditAmount", "pendingAmount") FROM stdin;
cmsrjvwpm00oeyke3y0f60wg9	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-09-01 00:00:00	septembre 2026	1200.00	1200.00	facture	2026-08-13 13:25:03.706	2026-08-13 13:25:03.706	scolarite	0.00	0.00
cmsrjvwq200ojyke3hhzmi84q	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-09-01 00:00:00	septembre 2026	500.00	500.00	facture	2026-08-13 13:25:03.722	2026-08-13 13:25:03.722	services	0.00	0.00
cmsrjvwqf00onyke3dprts42s	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-10-01 00:00:00	octobre 2026	1200.00	0.00	pending	2026-08-13 13:25:03.735	2026-08-13 13:25:03.735	scolarite	0.00	0.00
cmsrjvwqm00osyke321vmoe3m	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-10-01 00:00:00	octobre 2026	500.00	0.00	pending	2026-08-13 13:25:03.742	2026-08-13 13:25:03.742	services	0.00	0.00
cmsrjvwqs00owyke3q9lb9t14	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-11-01 00:00:00	novembre 2026	1200.00	0.00	pending	2026-08-13 13:25:03.749	2026-08-13 13:25:03.749	scolarite	0.00	0.00
cmsrjvwqy00p1yke3hpipjkf6	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-11-01 00:00:00	novembre 2026	500.00	0.00	pending	2026-08-13 13:25:03.754	2026-08-13 13:25:03.754	services	0.00	0.00
cmsrjvwr300p5yke3vv85tj85	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-12-01 00:00:00	décembre 2026	1200.00	0.00	pending	2026-08-13 13:25:03.759	2026-08-13 13:25:03.759	scolarite	0.00	0.00
cmsrjvwr700payke3v5ege05y	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2026-12-01 00:00:00	décembre 2026	500.00	0.00	pending	2026-08-13 13:25:03.764	2026-08-13 13:25:03.764	services	0.00	0.00
cmsrjvwrc00peyke3pigmfb6z	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-01-01 00:00:00	janvier 2027	1200.00	0.00	pending	2026-08-13 13:25:03.768	2026-08-13 13:25:03.768	scolarite	0.00	0.00
cmsrjvwrg00pjyke3mdsmdskp	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-01-01 00:00:00	janvier 2027	500.00	0.00	pending	2026-08-13 13:25:03.773	2026-08-13 13:25:03.773	services	0.00	0.00
cmsrjvwrl00pnyke3f52d1rss	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-02-01 00:00:00	février 2027	1200.00	0.00	pending	2026-08-13 13:25:03.777	2026-08-13 13:25:03.777	scolarite	0.00	0.00
cmsrjvwrq00psyke373zoo0iv	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-02-01 00:00:00	février 2027	500.00	0.00	pending	2026-08-13 13:25:03.782	2026-08-13 13:25:03.782	services	0.00	0.00
cmsrjvwrv00pwyke3umujnm3a	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-03-01 00:00:00	mars 2027	1200.00	0.00	pending	2026-08-13 13:25:03.787	2026-08-13 13:25:03.787	scolarite	0.00	0.00
cmsrjvws000q1yke36xd9p9hj	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-03-01 00:00:00	mars 2027	500.00	0.00	pending	2026-08-13 13:25:03.792	2026-08-13 13:25:03.792	services	0.00	0.00
cmsrjvws400q5yke31q3x05n3	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-04-01 00:00:00	avril 2027	1200.00	0.00	pending	2026-08-13 13:25:03.797	2026-08-13 13:25:03.797	scolarite	0.00	0.00
cmsrjvwsa00qayke3loj0yzoc	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-04-01 00:00:00	avril 2027	500.00	0.00	pending	2026-08-13 13:25:03.802	2026-08-13 13:25:03.802	services	0.00	0.00
cmsrjvwsf00qeyke36xgtarhj	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-05-01 00:00:00	mai 2027	1200.00	0.00	pending	2026-08-13 13:25:03.807	2026-08-13 13:25:03.807	scolarite	0.00	0.00
cmsrjvwsk00qjyke3coqjwhbz	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-05-01 00:00:00	mai 2027	500.00	0.00	pending	2026-08-13 13:25:03.813	2026-08-13 13:25:03.813	services	0.00	0.00
cmsrjvwsp00qnyke3byuk31mj	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-06-01 00:00:00	juin 2027	1200.00	0.00	pending	2026-08-13 13:25:03.817	2026-08-13 13:25:03.817	scolarite	0.00	0.00
cmsrjvwsu00qsyke3xflok7tx	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	2027-06-01 00:00:00	juin 2027	500.00	0.00	pending	2026-08-13 13:25:03.822	2026-08-13 13:25:03.822	services	0.00	0.00
cmsrkfj8v00x5yke33ay1bcd9	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-09-01 00:00:00	septembre 2026	1400.00	1400.00	facture	2026-08-13 13:40:19.375	2026-08-13 13:40:19.375	scolarite	0.00	0.00
cmsrkfj9800x9yke3cgis3ymf	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-09-01 00:00:00	septembre 2026	500.00	500.00	facture	2026-08-13 13:40:19.389	2026-08-13 13:40:19.389	services	0.00	0.00
cmsrkfj9l00xhyke317dqrzzj	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-10-01 00:00:00	octobre 2026	500.00	0.00	pending	2026-08-13 13:40:19.401	2026-08-13 13:40:19.401	services	0.00	0.00
cmsrkfj9r00xlyke32jv4dk8b	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-11-01 00:00:00	novembre 2026	1400.00	0.00	pending	2026-08-13 13:40:19.407	2026-08-13 13:40:19.407	scolarite	0.00	0.00
cmsrkfj9w00xpyke3zlex4m37	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-11-01 00:00:00	novembre 2026	500.00	0.00	pending	2026-08-13 13:40:19.413	2026-08-13 13:40:19.413	services	0.00	0.00
cmsrkfja200xtyke3gz8i6gjs	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-12-01 00:00:00	décembre 2026	1400.00	0.00	pending	2026-08-13 13:40:19.418	2026-08-13 13:40:19.418	scolarite	0.00	0.00
cmsrkfja700xxyke3u9exzjqf	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-12-01 00:00:00	décembre 2026	500.00	0.00	pending	2026-08-13 13:40:19.424	2026-08-13 13:40:19.424	services	0.00	0.00
cmsrkfjad00y1yke3bgasnr6z	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-01-01 00:00:00	janvier 2027	1400.00	0.00	pending	2026-08-13 13:40:19.429	2026-08-13 13:40:19.429	scolarite	0.00	0.00
cmsrkfjai00y5yke3jmcli0du	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-01-01 00:00:00	janvier 2027	500.00	0.00	pending	2026-08-13 13:40:19.434	2026-08-13 13:40:19.434	services	0.00	0.00
cmsrkfjan00y9yke3z3rxqr4p	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-02-01 00:00:00	février 2027	1400.00	0.00	pending	2026-08-13 13:40:19.439	2026-08-13 13:40:19.439	scolarite	0.00	0.00
cmsrkfjat00ydyke3jotcvfa4	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-02-01 00:00:00	février 2027	500.00	0.00	pending	2026-08-13 13:40:19.445	2026-08-13 13:40:19.445	services	0.00	0.00
cmsrkfjay00yhyke3f7imy07o	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-03-01 00:00:00	mars 2027	1400.00	0.00	pending	2026-08-13 13:40:19.45	2026-08-13 13:40:19.45	scolarite	0.00	0.00
cmsrkfjb300ylyke3y5c9afre	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-03-01 00:00:00	mars 2027	500.00	0.00	pending	2026-08-13 13:40:19.455	2026-08-13 13:40:19.455	services	0.00	0.00
cmsrkfjb800ypyke3985awwrh	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-04-01 00:00:00	avril 2027	1400.00	0.00	pending	2026-08-13 13:40:19.46	2026-08-13 13:40:19.46	scolarite	0.00	0.00
cmsrkfjbc00ytyke3m175j6fp	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-04-01 00:00:00	avril 2027	500.00	0.00	pending	2026-08-13 13:40:19.465	2026-08-13 13:40:19.465	services	0.00	0.00
cmsrkfjbh00yxyke3o5uwnxyx	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-05-01 00:00:00	mai 2027	1400.00	0.00	pending	2026-08-13 13:40:19.469	2026-08-13 13:40:19.469	scolarite	0.00	0.00
cmsrkfjbm00z1yke3uwje61p7	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-05-01 00:00:00	mai 2027	500.00	0.00	pending	2026-08-13 13:40:19.474	2026-08-13 13:40:19.474	services	0.00	0.00
cmsrkfjbq00z5yke3kys7ib9x	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-06-01 00:00:00	juin 2027	1400.00	1400.00	facture	2026-08-13 13:40:19.479	2026-08-13 13:40:19.479	scolarite	0.00	0.00
cmsrkfjbv00z9yke3w0wccc8t	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2027-06-01 00:00:00	juin 2027	500.00	0.00	pending	2026-08-13 13:40:19.483	2026-08-13 13:40:19.483	services	0.00	0.00
cmsrkfj9g00xdyke3f263sk6y	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	2026-10-01 00:00:00	octobre 2026	1400.00	1400.00	paid	2026-08-13 13:40:19.396	2026-08-13 13:41:52.669	scolarite	0.00	0.00
cmsrkj3ly010ayke3fptcl0l8	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-09-01 00:00:00	septembre 2026	1400.00	1400.00	facture	2026-08-13 13:43:05.735	2026-08-13 13:43:05.735	scolarite	0.00	0.00
cmsrkj3mb010eyke32um08a7w	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-09-01 00:00:00	septembre 2026	500.00	500.00	facture	2026-08-13 13:43:05.747	2026-08-13 13:43:05.747	services	0.00	0.00
cmsrkj3ml010iyke36tsbjdyx	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-10-01 00:00:00	octobre 2026	1400.00	0.00	pending	2026-08-13 13:43:05.758	2026-08-13 13:43:05.758	scolarite	0.00	0.00
cmsrkj3mq010myke3vxz1t4ru	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-10-01 00:00:00	octobre 2026	500.00	0.00	pending	2026-08-13 13:43:05.762	2026-08-13 13:43:05.762	services	0.00	0.00
cmsrkj3mw010qyke398nslepk	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-11-01 00:00:00	novembre 2026	1400.00	0.00	pending	2026-08-13 13:43:05.769	2026-08-13 13:43:05.769	scolarite	0.00	0.00
cmsrkj3n1010uyke3buzdgncn	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-11-01 00:00:00	novembre 2026	500.00	0.00	pending	2026-08-13 13:43:05.773	2026-08-13 13:43:05.773	services	0.00	0.00
cmsrkj3n7010yyke3oa94mp09	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-12-01 00:00:00	décembre 2026	1400.00	0.00	pending	2026-08-13 13:43:05.779	2026-08-13 13:43:05.779	scolarite	0.00	0.00
cmsrkj3nc0112yke3ercq0jit	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2026-12-01 00:00:00	décembre 2026	500.00	0.00	pending	2026-08-13 13:43:05.784	2026-08-13 13:43:05.784	services	0.00	0.00
cmsrkj3nj0116yke3asqz1xom	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-01-01 00:00:00	janvier 2027	1400.00	0.00	pending	2026-08-13 13:43:05.791	2026-08-13 13:43:05.791	scolarite	0.00	0.00
cmsrkj3ny011ayke31mkpbxax	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-01-01 00:00:00	janvier 2027	500.00	0.00	pending	2026-08-13 13:43:05.806	2026-08-13 13:43:05.806	services	0.00	0.00
cmsrkj3oe011eyke3pb06qnyt	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-02-01 00:00:00	février 2027	1400.00	0.00	pending	2026-08-13 13:43:05.821	2026-08-13 13:43:05.821	scolarite	0.00	0.00
cmsrkj3ot011iyke3tkaf5y5c	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-02-01 00:00:00	février 2027	500.00	0.00	pending	2026-08-13 13:43:05.836	2026-08-13 13:43:05.836	services	0.00	0.00
cmsrkj3p9011myke3lwk9bmeg	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-03-01 00:00:00	mars 2027	1400.00	0.00	pending	2026-08-13 13:43:05.853	2026-08-13 13:43:05.853	scolarite	0.00	0.00
cmsrkj3pp011qyke3dbogv5au	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-03-01 00:00:00	mars 2027	500.00	0.00	pending	2026-08-13 13:43:05.868	2026-08-13 13:43:05.868	services	0.00	0.00
cmsrkj3q4011uyke3h8z5gy1o	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-04-01 00:00:00	avril 2027	1400.00	0.00	pending	2026-08-13 13:43:05.884	2026-08-13 13:43:05.884	scolarite	0.00	0.00
cmsrkj3qj011yyke326qahgfh	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-04-01 00:00:00	avril 2027	500.00	0.00	pending	2026-08-13 13:43:05.899	2026-08-13 13:43:05.899	services	0.00	0.00
cmsrkj3qw0122yke3qebk285q	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-05-01 00:00:00	mai 2027	1400.00	0.00	pending	2026-08-13 13:43:05.912	2026-08-13 13:43:05.912	scolarite	0.00	0.00
cmsrkj3r40126yke3t3w4lg2l	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-05-01 00:00:00	mai 2027	500.00	0.00	pending	2026-08-13 13:43:05.92	2026-08-13 13:43:05.92	services	0.00	0.00
cmsrkj3rb012ayke323tc6ifi	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-06-01 00:00:00	juin 2027	1400.00	1400.00	facture	2026-08-13 13:43:05.927	2026-08-13 13:43:05.927	scolarite	0.00	0.00
cmsrkj3rh012eyke3ibzh2xj7	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	2027-06-01 00:00:00	juin 2027	500.00	0.00	pending	2026-08-13 13:43:05.934	2026-08-13 13:43:05.934	services	0.00	0.00
cmsrkt2b6000xf5cwmyve61vz	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2026-09-01 00:00:00	septembre 2026	1000.00	0.00	pending	2026-08-13 13:50:50.61	2026-08-13 13:50:50.696	scolarite	0.00	0.00
cmsrkt2bj0011f5cwsrk56fai	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2026-10-01 00:00:00	octobre 2026	1000.00	0.00	pending	2026-08-13 13:50:50.624	2026-08-13 13:50:50.704	scolarite	0.00	0.00
cmsrkt2bp0015f5cw0ef63ssl	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2026-11-01 00:00:00	novembre 2026	1000.00	0.00	pending	2026-08-13 13:50:50.63	2026-08-13 13:50:50.71	scolarite	0.00	0.00
cmsrkt2by0019f5cwh0enp3bc	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2026-12-01 00:00:00	décembre 2026	1000.00	0.00	pending	2026-08-13 13:50:50.638	2026-08-13 13:50:50.717	scolarite	0.00	0.00
cmsrkt2c4001df5cwl7gzd99y	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2027-01-01 00:00:00	janvier 2027	1000.00	0.00	pending	2026-08-13 13:50:50.644	2026-08-13 13:50:50.724	scolarite	0.00	0.00
cmsrkt2ca001hf5cw2i87fwa9	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2027-02-01 00:00:00	février 2027	1000.00	0.00	pending	2026-08-13 13:50:50.65	2026-08-13 13:50:50.73	scolarite	0.00	0.00
cmsrkt2cg001lf5cwu9zn0ix1	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2027-03-01 00:00:00	mars 2027	1000.00	0.00	pending	2026-08-13 13:50:50.657	2026-08-13 13:50:50.736	scolarite	0.00	0.00
cmsrkt2cm001pf5cw975z940q	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2027-04-01 00:00:00	avril 2027	1000.00	0.00	pending	2026-08-13 13:50:50.662	2026-08-13 13:50:50.743	scolarite	0.00	0.00
cmsrkt2cr001tf5cw01z5j2y7	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2027-05-01 00:00:00	mai 2027	1000.00	0.00	pending	2026-08-13 13:50:50.667	2026-08-13 13:50:50.75	scolarite	0.00	0.00
cmsrkt2cw001xf5cwh5g6xbq9	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	2027-06-01 00:00:00	juin 2027	1000.00	0.00	pending	2026-08-13 13:50:50.673	2026-08-13 13:50:50.757	scolarite	0.00	0.00
cmsrkvaxh00c8f5cwkj88wgcs	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2026-09-01 00:00:00	septembre 2026	1300.00	1300.00	facture	2026-08-13 13:52:35.093	2026-08-13 13:52:35.093	scolarite	0.00	0.00
cmsrkvaxv00ccf5cw4lse0gtp	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2026-10-01 00:00:00	octobre 2026	1300.00	0.00	pending	2026-08-13 13:52:35.108	2026-08-13 13:52:35.108	scolarite	0.00	0.00
cmsrkvay100cgf5cw2mvv1hxy	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2026-11-01 00:00:00	novembre 2026	1300.00	0.00	pending	2026-08-13 13:52:35.113	2026-08-13 13:52:35.113	scolarite	0.00	0.00
cmsrkvay600ckf5cw703jvnch	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2026-12-01 00:00:00	décembre 2026	1300.00	0.00	pending	2026-08-13 13:52:35.119	2026-08-13 13:52:35.119	scolarite	0.00	0.00
cmsrkvayc00cof5cwptlo8rhr	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2027-01-01 00:00:00	janvier 2027	1300.00	0.00	pending	2026-08-13 13:52:35.124	2026-08-13 13:52:35.124	scolarite	0.00	0.00
cmsrkvayh00csf5cwksxtkj79	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2027-02-01 00:00:00	février 2027	1300.00	0.00	pending	2026-08-13 13:52:35.13	2026-08-13 13:52:35.13	scolarite	0.00	0.00
cmsrkvaym00cwf5cwypi4mxtp	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2027-03-01 00:00:00	mars 2027	1300.00	0.00	pending	2026-08-13 13:52:35.135	2026-08-13 13:52:35.135	scolarite	0.00	0.00
cmsrkvayr00d0f5cwgjow155o	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2027-04-01 00:00:00	avril 2027	1300.00	0.00	pending	2026-08-13 13:52:35.14	2026-08-13 13:52:35.14	scolarite	0.00	0.00
cmsrkvayw00d4f5cw55uxic0o	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2027-05-01 00:00:00	mai 2027	1300.00	0.00	pending	2026-08-13 13:52:35.145	2026-08-13 13:52:35.145	scolarite	0.00	0.00
cmsrkvaz000d8f5cwoz2vrs1h	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	2027-06-01 00:00:00	juin 2027	1300.00	1300.00	facture	2026-08-13 13:52:35.149	2026-08-13 13:52:35.149	scolarite	0.00	0.00
cmsrm5p2i01e8f5cwc5ixrjwu	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2026-09-01 00:00:00	septembre 2026	1000.00	1000.00	facture	2026-08-13 14:28:39.594	2026-08-13 14:28:39.594	scolarite	0.00	0.00
cmsrm5p2w01ecf5cw4mftdjhn	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2026-10-01 00:00:00	octobre 2026	1000.00	0.00	pending	2026-08-13 14:28:39.608	2026-08-13 14:28:39.608	scolarite	0.00	0.00
cmsrm5p3101egf5cw14x1ma7n	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2026-11-01 00:00:00	novembre 2026	1000.00	0.00	pending	2026-08-13 14:28:39.614	2026-08-13 14:28:39.614	scolarite	0.00	0.00
cmsrm5p3701ekf5cwjqzim3lq	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2026-12-01 00:00:00	décembre 2026	1000.00	0.00	pending	2026-08-13 14:28:39.619	2026-08-13 14:28:39.619	scolarite	0.00	0.00
cmsrm5p3c01eof5cw2mb16449	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2027-01-01 00:00:00	janvier 2027	1000.00	0.00	pending	2026-08-13 14:28:39.625	2026-08-13 14:28:39.625	scolarite	0.00	0.00
cmsrm5p3i01esf5cw22wltn8p	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2027-02-01 00:00:00	février 2027	1000.00	0.00	pending	2026-08-13 14:28:39.63	2026-08-13 14:28:39.63	scolarite	0.00	0.00
cmsrm5p3n01ewf5cwwfbio3bz	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2027-03-01 00:00:00	mars 2027	1000.00	0.00	pending	2026-08-13 14:28:39.636	2026-08-13 14:28:39.636	scolarite	0.00	0.00
cmsrm5p3t01f0f5cwgg3x3zmu	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2027-04-01 00:00:00	avril 2027	1000.00	0.00	pending	2026-08-13 14:28:39.641	2026-08-13 14:28:39.641	scolarite	0.00	0.00
cmsrm5p3x01f4f5cw1amfbbw2	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2027-05-01 00:00:00	mai 2027	1000.00	0.00	pending	2026-08-13 14:28:39.646	2026-08-13 14:28:39.646	scolarite	0.00	0.00
cmsrm5p4201f8f5cw9o6oi9rt	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	2027-06-01 00:00:00	juin 2027	1000.00	1000.00	facture	2026-08-13 14:28:39.651	2026-08-13 14:28:39.651	scolarite	0.00	0.00
cmsrm6yuc01fff5cwcizunxug	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2026-09-01 00:00:00	septembre 2026	1000.00	1000.00	facture	2026-08-13 14:29:38.916	2026-08-13 14:29:38.916	scolarite	0.00	0.00
cmsrm6yuo01fjf5cweh7iibd8	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2026-10-01 00:00:00	octobre 2026	1000.00	0.00	pending	2026-08-13 14:29:38.928	2026-08-13 14:29:38.928	scolarite	0.00	0.00
cmsrm6yuu01fnf5cwc694v540	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2026-11-01 00:00:00	novembre 2026	1000.00	0.00	pending	2026-08-13 14:29:38.934	2026-08-13 14:29:38.934	scolarite	0.00	0.00
cmsrm6yv001frf5cw5f4wp7ye	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2026-12-01 00:00:00	décembre 2026	1000.00	0.00	pending	2026-08-13 14:29:38.94	2026-08-13 14:29:38.94	scolarite	0.00	0.00
cmsrm6yv601fvf5cw388o75oa	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2027-01-01 00:00:00	janvier 2027	1000.00	0.00	pending	2026-08-13 14:29:38.947	2026-08-13 14:29:38.947	scolarite	0.00	0.00
cmsrm6yvc01fzf5cwa5fafkar	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2027-02-01 00:00:00	février 2027	1000.00	0.00	pending	2026-08-13 14:29:38.953	2026-08-13 14:29:38.953	scolarite	0.00	0.00
cmsrm6yvi01g3f5cwdku8l8en	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2027-03-01 00:00:00	mars 2027	1000.00	0.00	pending	2026-08-13 14:29:38.958	2026-08-13 14:29:38.958	scolarite	0.00	0.00
cmsrm6yvo01g7f5cwnfh6f0hn	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2027-04-01 00:00:00	avril 2027	1000.00	0.00	pending	2026-08-13 14:29:38.964	2026-08-13 14:29:38.964	scolarite	0.00	0.00
cmsrm6yvs01gbf5cwnffsliec	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2027-05-01 00:00:00	mai 2027	1000.00	0.00	pending	2026-08-13 14:29:38.969	2026-08-13 14:29:38.969	scolarite	0.00	0.00
cmsrm6yvx01gff5cwbe44dtvh	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	2027-06-01 00:00:00	juin 2027	1000.00	1000.00	facture	2026-08-13 14:29:38.974	2026-08-13 14:29:38.974	scolarite	0.00	0.00
cmsrm7b9601gmf5cwxdwda1we	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2026-09-01 00:00:00	septembre 2026	1100.00	1100.00	facture	2026-08-13 14:29:55.002	2026-08-13 14:29:55.002	scolarite	0.00	0.00
cmsrm7b9f01gqf5cw7fh5dbjk	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2026-10-01 00:00:00	octobre 2026	1100.00	0.00	pending	2026-08-13 14:29:55.011	2026-08-13 14:29:55.011	scolarite	0.00	0.00
cmsrm7b9l01guf5cwzv5m7bhc	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2026-11-01 00:00:00	novembre 2026	1100.00	0.00	pending	2026-08-13 14:29:55.017	2026-08-13 14:29:55.017	scolarite	0.00	0.00
cmsrm7b9q01gyf5cwmmsoa19k	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2026-12-01 00:00:00	décembre 2026	1100.00	0.00	pending	2026-08-13 14:29:55.022	2026-08-13 14:29:55.022	scolarite	0.00	0.00
cmsrm7b9v01h2f5cwjxbvsr41	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2027-01-01 00:00:00	janvier 2027	1100.00	0.00	pending	2026-08-13 14:29:55.027	2026-08-13 14:29:55.027	scolarite	0.00	0.00
cmsrm7ba001h6f5cwjwr15vm8	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2027-02-01 00:00:00	février 2027	1100.00	0.00	pending	2026-08-13 14:29:55.033	2026-08-13 14:29:55.033	scolarite	0.00	0.00
cmsrm7ba601haf5cwozb769t1	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2027-03-01 00:00:00	mars 2027	1100.00	0.00	pending	2026-08-13 14:29:55.038	2026-08-13 14:29:55.038	scolarite	0.00	0.00
cmsrm7bab01hef5cwp5kc1mt8	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2027-04-01 00:00:00	avril 2027	1100.00	0.00	pending	2026-08-13 14:29:55.043	2026-08-13 14:29:55.043	scolarite	0.00	0.00
cmsrm7baf01hif5cwrcb3ma30	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2027-05-01 00:00:00	mai 2027	1100.00	0.00	pending	2026-08-13 14:29:55.048	2026-08-13 14:29:55.048	scolarite	0.00	0.00
cmsrm7bak01hmf5cwdiyr68lk	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	2027-06-01 00:00:00	juin 2027	1100.00	1100.00	facture	2026-08-13 14:29:55.053	2026-08-13 14:29:55.053	scolarite	0.00	0.00
\.


--
-- Data for Name: factures; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.factures (id, "schoolId", "inscriptionId", number, "totalAmount", "paidAmount", status, "signedAt", "createdAt", "updatedAt", "creditAmount", "pendingAmount") FROM stdin;
cmsrkt3eg005ef5cws9iqz2i4	cms9amf4v00028dv2ukwnqwnv	cmsrkt2lc002xf5cwucbltcyj	FAC-2026-0012	3800.00	3800.00	signed	2026-08-13 13:50:52.754	2026-08-13 13:50:52.025	2026-08-13 14:28:21.188	0.00	0.00
cmsrkt2vx003uf5cwrcqy1py0	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sf003qf5cwsoo5fmw6	FAC-2026-0004	3000.00	3000.00	signed	2026-08-13 13:50:52.411	2026-08-13 13:50:51.357	2026-08-13 14:29:33.631	0.00	0.00
cmsrkt2zg0041f5cw1c8mzg49	cms9amf4v00028dv2ukwnqwnv	cmsrkt2sa003nf5cwrxrz1e53	FAC-2026-0005	3000.00	3000.00	signed	2026-08-13 13:50:52.458	2026-08-13 13:50:51.484	2026-08-13 14:29:45.23	0.00	0.00
cmsrkfj5e00wwyke34wb3lmag	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	FAC-2026-0002	4500.00	4500.00	signed	2026-08-13 13:42:33.361	2026-08-13 13:40:19.251	2026-08-13 13:42:33.362	0.00	0.00
cmsrkj3ic0101yke3vnxbf89o	cms9amf4v00028dv2ukwnqwnv	cmsrkbpf500wryke33eucx5q5	FAC-2026-0003	4500.00	4500.00	signed	2026-08-13 13:44:03.305	2026-08-13 13:43:05.605	2026-08-13 13:44:03.306	0.00	0.00
cmsrjvwl700o5yke3csuqf7ou	cms9amf4v00028dv2ukwnqwnv	cmsrjun2u00o0yke3a3327j3w	FAC-2026-0001	2900.00	2900.00	signed	2026-08-13 13:25:58.758	2026-08-13 13:25:03.547	2026-08-13 13:44:40.505	0.00	0.00
cmsrkt3230048f5cwp1hzehsd	cms9amf4v00028dv2ukwnqwnv	cmsrkt2qv003jf5cwutxai7fj	FAC-2026-0006	3200.00	0.00	signed	2026-08-13 13:50:52.494	2026-08-13 13:50:51.579	2026-08-13 13:50:52.495	0.00	0.00
cmsrkt34x004ff5cwo2cc0g23	cms9amf4v00028dv2ukwnqwnv	cmsrkt2pn003ff5cw6lpgf740	FAC-2026-0007	3200.00	0.00	signed	2026-08-13 13:50:52.537	2026-08-13 13:50:51.681	2026-08-13 13:50:52.538	0.00	0.00
cmsrkt36p004mf5cwzu6qi53z	cms9amf4v00028dv2ukwnqwnv	cmsrkt2pi003cf5cw1133l6a3	FAC-2026-0008	3200.00	0.00	signed	2026-08-13 13:50:52.587	2026-08-13 13:50:51.745	2026-08-13 13:50:52.589	0.00	0.00
cmsrkt38z004tf5cw8abtxpa6	cms9amf4v00028dv2ukwnqwnv	cmsrkt2o00038f5cw9xuzcirp	FAC-2026-0009	3400.00	0.00	signed	2026-08-13 13:50:52.622	2026-08-13 13:50:51.827	2026-08-13 13:50:52.622	0.00	0.00
cmsrkt3b60050f5cwr96h4ylb	cms9amf4v00028dv2ukwnqwnv	cmsrkt2mo0034f5cwk58qgmpe	FAC-2026-0010	3400.00	0.00	signed	2026-08-13 13:50:52.671	2026-08-13 13:50:51.906	2026-08-13 13:50:52.672	0.00	0.00
cmsrkt3cy0057f5cwdur65231	cms9amf4v00028dv2ukwnqwnv	cmsrkt2mh0031f5cw00qpla7u	FAC-2026-0011	3400.00	0.00	signed	2026-08-13 13:50:52.722	2026-08-13 13:50:51.97	2026-08-13 13:50:52.723	0.00	0.00
cmsrkt3g1005lf5cw6o3zmhwt	cms9amf4v00028dv2ukwnqwnv	cmsrkt2k2002tf5cw2oi628jn	FAC-2026-0013	3800.00	0.00	signed	2026-08-13 13:50:52.787	2026-08-13 13:50:52.081	2026-08-13 13:50:52.788	0.00	0.00
cmsrkt3j7005sf5cwxvkjulx9	cms9amf4v00028dv2ukwnqwnv	cmsrkt2jw002qf5cwcyvcyz02	FAC-2026-0014	3800.00	0.00	signed	2026-08-13 13:50:52.821	2026-08-13 13:50:52.195	2026-08-13 13:50:52.822	0.00	0.00
cmsrkt3lg005zf5cwj0cm9kpb	cms9amf4v00028dv2ukwnqwnv	cmsrkt2i5002mf5cwwf8sx6u7	FAC-2026-0015	4000.00	0.00	signed	2026-08-13 13:50:52.857	2026-08-13 13:50:52.276	2026-08-13 13:50:52.858	0.00	0.00
cmsrkt3n70066f5cw3y3vlj6c	cms9amf4v00028dv2ukwnqwnv	cmsrkpray013wyke3um49wolc	FAC-2026-0016	3000.00	0.00	signed	2026-08-13 13:50:52.892	2026-08-13 13:50:52.339	2026-08-13 13:50:52.893	0.00	0.00
cmsrkugvs00bhf5cwsejs1sdd	cms9amf4v00028dv2ukwnqwnv	cmsrkugu300bcf5cwxcgk4pps	FAC-2026-0017	3000.00	0.00	signed	2026-08-13 13:51:56.186	2026-08-13 13:51:56.153	2026-08-13 13:51:56.187	0.00	0.00
\.


--
-- Data for Name: avoir_allocations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.avoir_allocations (id, "avoirId", kind, "factureId", "echeanceId", amount, "createdAt") FROM stdin;
\.


--
-- Data for Name: bank_accounts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bank_accounts (id, "schoolId", banque, agence, rib, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: discount_reasons; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.discount_reasons (id, "schoolId", name, "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.services (id, "schoolId", name, description, "isActive", "createdAt", "updatedAt", frequency, "discountPolicy") FROM stdin;
cmsreszoc00kh14mrpw12pyj4	cms9amf4v00028dv2ukwnqwnv	Frais d'inscription	frais inscription	t	2026-08-13 11:02:49.501	2026-08-13 11:02:49.501	annuel	standard
cmsreu3pd00kt14mrqgonnlip	cms9amf4v00028dv2ukwnqwnv	Transport	transport	t	2026-08-13 11:03:41.375	2026-08-13 11:03:41.375	mensuel	standard
cmsrkugow00azf5cwlvf9jwrh	cms9amf4v00028dv2ukwnqwnv	ZZ-DEPART Scolarité A	\N	t	2026-08-13 13:51:55.904	2026-08-13 13:51:55.904	mensuel	standard
cmsrkugq000b1f5cwv61j0khv	cms9amf4v00028dv2ukwnqwnv	ZZ-DEPART Scolarité B	\N	t	2026-08-13 13:51:55.944	2026-08-13 13:51:55.944	mensuel	standard
\.


--
-- Data for Name: discounts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.discounts (id, "schoolId", name, type, value, "reasonId", "isActive", "createdAt", "updatedAt", tier, "defaultRecurrence", "defaultServiceId") FROM stdin;
cmsrexnp100ln14mr84tpm0ff	cms9amf4v00028dv2ukwnqwnv	Remise Fratrie 100DH	fixed	100.00	\N	t	2026-08-13 11:06:27.253	2026-08-13 11:06:27.253	standard	both	\N
cmsrez22f00lp14mr5qo61o22	cms9amf4v00028dv2ukwnqwnv	Remise Employee 200DH	fixed	200.00	\N	t	2026-08-13 11:07:32.535	2026-08-13 11:07:32.535	standard	both	\N
\.


--
-- Data for Name: document_sequences; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.document_sequences (id, "schoolId", kind, year, "lastValue", "updatedAt") FROM stdin;
774b74ff-029d-41ae-845b-d9e8dc51ac61	cms9amf4v00028dv2ukwnqwnv	FACTURE	2026	17	2026-08-13 13:51:56.15
76b4d4d8-f3fc-480a-87b9-6441ec75d3d0	cms9amf4v00028dv2ukwnqwnv	MATRICULE	2026	40	2026-08-13 13:51:56.15
b41923ed-87e7-49b2-8178-a42a41c0f00a	cms9amf4v00028dv2ukwnqwnv	RECEIPT	2026	17	2026-08-13 13:51:56.186
f82a8871-d59f-4699-ae0c-0aa480ead791	cms9amf4v00028dv2ukwnqwnv	ENCAISSEMENT	2026	1	2026-08-13 13:41:52.637
\.


--
-- Data for Name: document_types; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.document_types (id, "schoolId", name, required, "order", "isActive", "createdAt", "updatedAt", category, "requiredIf") FROM stdin;
cmsrgg47u0023xskcw81v9i7v	cms9amf4v00028dv2ukwnqwnv	Acte de naissance	t	1	t	2026-08-13 11:48:48.09	2026-08-13 11:48:48.09	inscription	\N
cmsrgh76i0025xskcpbcur66o	cms9amf4v00028dv2ukwnqwnv	Certificat de radiation 	t	2	t	2026-08-13 11:49:38.586	2026-08-13 11:49:38.586	inscription	previous_school
\.


--
-- Data for Name: encaissements; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.encaissements (id, "schoolId", "inscriptionId", number, amount, method, reference, "paidAt", note, "createdAt", "familyRef", status, "validatedAt", "validatedById", "validatedByLabel", "cancelledAt", "cancelledById", "cancelledByLabel", "cancelReason", "recordedById", "recordedByLabel") FROM stdin;
cmsrkhj7n00ziyke37i3ab8fd	cms9amf4v00028dv2ukwnqwnv	cmsrkbpfe00wtyke3qqshboo9	ENC-2026-0001	1400.00	cash	\N	2026-08-13 13:41:52.642	\N	2026-08-13 13:41:52.643	\N	validated	2026-08-13 13:41:52.639	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
\.


--
-- Data for Name: echeance_allocations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.echeance_allocations (id, "encaissementId", "echeanceId", amount) FROM stdin;
cmsrkhj8300zkyke39q8oaotr	cmsrkhj7n00ziyke37i3ab8fd	cmsrkfj9g00xdyke3f263sk6y	1400.00
\.


--
-- Data for Name: echeance_lines; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.echeance_lines (id, "echeanceId", "serviceId", label, amount) FROM stdin;
cmsrjvwpm00ogyke30gha7h10	cmsrjvwpm00oeyke3y0f60wg9	\N	Scolarité	1300.00
cmsrjvwpm00ohyke3oreq1wbw	cmsrjvwpm00oeyke3y0f60wg9	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwq200olyke3p73qp1dm	cmsrjvwq200ojyke3hhzmi84q	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwqf00opyke32746ttxx	cmsrjvwqf00onyke3dprts42s	\N	Scolarité	1300.00
cmsrjvwqf00oqyke3400qszxf	cmsrjvwqf00onyke3dprts42s	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwqm00ouyke3q2tj549p	cmsrjvwqm00osyke321vmoe3m	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwqs00oyyke3593x8c6o	cmsrjvwqs00owyke3q9lb9t14	\N	Scolarité	1300.00
cmsrjvwqt00ozyke3lky8ispl	cmsrjvwqs00owyke3q9lb9t14	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwqy00p3yke33z1vhra5	cmsrjvwqy00p1yke3hpipjkf6	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwr300p7yke3scpjrm55	cmsrjvwr300p5yke3vv85tj85	\N	Scolarité	1300.00
cmsrjvwr300p8yke3q2r14qil	cmsrjvwr300p5yke3vv85tj85	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwr700pcyke374hq77mg	cmsrjvwr700payke3v5ege05y	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwrc00pgyke3g1opfxch	cmsrjvwrc00peyke3pigmfb6z	\N	Scolarité	1300.00
cmsrjvwrc00phyke307rxkkyz	cmsrjvwrc00peyke3pigmfb6z	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwrg00plyke34hc2gl8j	cmsrjvwrg00pjyke3mdsmdskp	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwrl00ppyke3lojcevj7	cmsrjvwrl00pnyke3f52d1rss	\N	Scolarité	1300.00
cmsrjvwrl00pqyke3lggmte4z	cmsrjvwrl00pnyke3f52d1rss	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwrq00puyke38k52e75e	cmsrjvwrq00psyke373zoo0iv	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwrv00pyyke3i6d949b8	cmsrjvwrv00pwyke3umujnm3a	\N	Scolarité	1300.00
cmsrjvwrv00pzyke37guh940u	cmsrjvwrv00pwyke3umujnm3a	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvws000q3yke3urrc6551	cmsrjvws000q1yke36xd9p9hj	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvws500q7yke3ntuwsg8v	cmsrjvws400q5yke31q3x05n3	\N	Scolarité	1300.00
cmsrjvws500q8yke3dzjgjghf	cmsrjvws400q5yke31q3x05n3	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwsa00qcyke3027vs8n6	cmsrjvwsa00qayke3loj0yzoc	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwsf00qgyke3wpzwskyw	cmsrjvwsf00qeyke36xgtarhj	\N	Scolarité	1300.00
cmsrjvwsf00qhyke3gu8enynl	cmsrjvwsf00qeyke36xgtarhj	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwsk00qlyke3fphduxwj	cmsrjvwsk00qjyke3coqjwhbz	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrjvwsp00qpyke367aoiv5z	cmsrjvwsp00qnyke3byuk31mj	\N	Scolarité	1300.00
cmsrjvwsp00qqyke3f9qw1pwy	cmsrjvwsp00qnyke3byuk31mj	\N	Remise — Remise Fratrie 100DH	-100.00
cmsrjvwsu00quyke3jw8lxpst	cmsrjvwsu00qsyke3xflok7tx	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfj8v00x7yke3jvtq2n4t	cmsrkfj8v00x5yke33ay1bcd9	\N	Scolarité	1400.00
cmsrkfj9900xbyke360mvdk4k	cmsrkfj9800x9yke3cgis3ymf	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfj9g00xfyke3e9awdhid	cmsrkfj9g00xdyke3f263sk6y	\N	Scolarité	1400.00
cmsrkfj9l00xjyke3nzx137x9	cmsrkfj9l00xhyke317dqrzzj	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfj9r00xnyke3w8caozfc	cmsrkfj9r00xlyke32jv4dk8b	\N	Scolarité	1400.00
cmsrkfj9x00xryke3mzz6vt1s	cmsrkfj9w00xpyke3zlex4m37	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfja200xvyke3df58hefe	cmsrkfja200xtyke3gz8i6gjs	\N	Scolarité	1400.00
cmsrkfja800xzyke3apkmc78r	cmsrkfja700xxyke3u9exzjqf	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfjad00y3yke373f8amv9	cmsrkfjad00y1yke3bgasnr6z	\N	Scolarité	1400.00
cmsrkfjai00y7yke3f11093rn	cmsrkfjai00y5yke3jmcli0du	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfjan00ybyke3j6zguev7	cmsrkfjan00y9yke3z3rxqr4p	\N	Scolarité	1400.00
cmsrkfjat00yfyke3i7xseupy	cmsrkfjat00ydyke3jotcvfa4	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfjay00yjyke34y2reos8	cmsrkfjay00yhyke3f7imy07o	\N	Scolarité	1400.00
cmsrkfjb300ynyke38yh6xwxa	cmsrkfjb300ylyke3y5c9afre	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfjb800yryke3bkuxow2j	cmsrkfjb800ypyke3985awwrh	\N	Scolarité	1400.00
cmsrkfjbc00yvyke3am1vs1h8	cmsrkfjbc00ytyke3m175j6fp	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfjbh00yzyke3yduzcop5	cmsrkfjbh00yxyke3o5uwnxyx	\N	Scolarité	1400.00
cmsrkfjbm00z3yke3n7xb707y	cmsrkfjbm00z1yke3uwje61p7	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkfjbr00z7yke30drioc44	cmsrkfjbq00z5yke3kys7ib9x	\N	Scolarité	1400.00
cmsrkfjbv00zbyke3rghcj678	cmsrkfjbv00z9yke3w0wccc8t	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3lz010cyke3fhttlvup	cmsrkj3ly010ayke3fptcl0l8	\N	Scolarité	1400.00
cmsrkj3mb010gyke39d220jr8	cmsrkj3mb010eyke32um08a7w	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3ml010kyke3xayaoqxi	cmsrkj3ml010iyke36tsbjdyx	\N	Scolarité	1400.00
cmsrkj3mq010oyke32aqptf08	cmsrkj3mq010myke3vxz1t4ru	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3mw010syke3nauuirnb	cmsrkj3mw010qyke398nslepk	\N	Scolarité	1400.00
cmsrkj3n1010wyke3wutkzmzm	cmsrkj3n1010uyke3buzdgncn	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3n70110yke3ltbsqm09	cmsrkj3n7010yyke3oa94mp09	\N	Scolarité	1400.00
cmsrkj3nc0114yke3qoe1nmmz	cmsrkj3nc0112yke3ercq0jit	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3nj0118yke3kgfhn155	cmsrkj3nj0116yke3asqz1xom	\N	Scolarité	1400.00
cmsrkj3nz011cyke3fmtbnhev	cmsrkj3ny011ayke31mkpbxax	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3oe011gyke3a9v7fsdq	cmsrkj3oe011eyke3pb06qnyt	\N	Scolarité	1400.00
cmsrkj3ot011kyke33s9izzk7	cmsrkj3ot011iyke3tkaf5y5c	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3pa011oyke31offvdcm	cmsrkj3p9011myke3lwk9bmeg	\N	Scolarité	1400.00
cmsrkj3pp011syke3mota32xo	cmsrkj3pp011qyke3dbogv5au	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3q5011wyke3i7z9xehg	cmsrkj3q4011uyke3h8z5gy1o	\N	Scolarité	1400.00
cmsrkj3qk0120yke3k5p0os0o	cmsrkj3qj011yyke326qahgfh	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3qw0124yke3s5q41dh4	cmsrkj3qw0122yke3qebk285q	\N	Scolarité	1400.00
cmsrkj3r40128yke3qxxabjvr	cmsrkj3r40126yke3t3w4lg2l	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkj3rb012cyke3p32hbqh5	cmsrkj3rb012ayke323tc6ifi	\N	Scolarité	1400.00
cmsrkj3rh012gyke3fnzgh0lh	cmsrkj3rh012eyke3ibzh2xj7	cmsreu3pd00kt14mrqgonnlip	Transport	500.00
cmsrkt2dk0021f5cwx9fhh86q	cmsrkt2b6000xf5cwmyve61vz	\N	Scolarité	1000.00
cmsrkt2ds0023f5cw7zml1kug	cmsrkt2bj0011f5cwsrk56fai	\N	Scolarité	1000.00
cmsrkt2dy0025f5cwvpoot5jv	cmsrkt2bp0015f5cw0ef63ssl	\N	Scolarité	1000.00
cmsrkt2e50027f5cw0cfxxhpx	cmsrkt2by0019f5cwh0enp3bc	\N	Scolarité	1000.00
cmsrkt2ec0029f5cwhconj09y	cmsrkt2c4001df5cwl7gzd99y	\N	Scolarité	1000.00
cmsrkt2ei002bf5cwzqqk8imv	cmsrkt2ca001hf5cw2i87fwa9	\N	Scolarité	1000.00
cmsrkt2eo002df5cwdjb2yhl4	cmsrkt2cg001lf5cwu9zn0ix1	\N	Scolarité	1000.00
cmsrkt2ev002ff5cwpr5gv6xq	cmsrkt2cm001pf5cw975z940q	\N	Scolarité	1000.00
cmsrkt2f2002hf5cwnu50bdvq	cmsrkt2cr001tf5cw01z5j2y7	\N	Scolarité	1000.00
cmsrkt2fa002jf5cwvzz7e2ax	cmsrkt2cw001xf5cwh5g6xbq9	\N	Scolarité	1000.00
cmsrkvaxh00caf5cw3bz9h488	cmsrkvaxh00c8f5cwkj88wgcs	\N	Scolarité	1300.00
cmsrkvaxv00cef5cwi4tq6w9n	cmsrkvaxv00ccf5cw4lse0gtp	\N	Scolarité	1300.00
cmsrkvay100cif5cwuspxmd16	cmsrkvay100cgf5cw2mvv1hxy	\N	Scolarité	1300.00
cmsrkvay700cmf5cw5l4e53ez	cmsrkvay600ckf5cw703jvnch	\N	Scolarité	1300.00
cmsrkvayc00cqf5cw9ryd4o2u	cmsrkvayc00cof5cwptlo8rhr	\N	Scolarité	1300.00
cmsrkvayh00cuf5cwe1t02pdb	cmsrkvayh00csf5cwksxtkj79	\N	Scolarité	1300.00
cmsrkvaym00cyf5cw5zwa7ij4	cmsrkvaym00cwf5cwypi4mxtp	\N	Scolarité	1300.00
cmsrkvayr00d2f5cwvxl7de0d	cmsrkvayr00d0f5cwgjow155o	\N	Scolarité	1300.00
cmsrkvayw00d6f5cwd2a7qmwt	cmsrkvayw00d4f5cw55uxic0o	\N	Scolarité	1300.00
cmsrkvaz100daf5cwbre8w42h	cmsrkvaz000d8f5cwoz2vrs1h	\N	Scolarité	1300.00
cmsrm5p2i01eaf5cw0qf1j2mm	cmsrm5p2i01e8f5cwc5ixrjwu	\N	Scolarité	1000.00
cmsrm5p2w01eef5cwnvnskqp0	cmsrm5p2w01ecf5cw4mftdjhn	\N	Scolarité	1000.00
cmsrm5p3101eif5cwrzs68m89	cmsrm5p3101egf5cw14x1ma7n	\N	Scolarité	1000.00
cmsrm5p3701emf5cweqm9se54	cmsrm5p3701ekf5cwjqzim3lq	\N	Scolarité	1000.00
cmsrm5p3c01eqf5cw9nlpr5rp	cmsrm5p3c01eof5cw2mb16449	\N	Scolarité	1000.00
cmsrm5p3i01euf5cwkh2xq4is	cmsrm5p3i01esf5cw22wltn8p	\N	Scolarité	1000.00
cmsrm5p3n01eyf5cww3xe80gy	cmsrm5p3n01ewf5cwwfbio3bz	\N	Scolarité	1000.00
cmsrm5p3t01f2f5cw4u2ktcdo	cmsrm5p3t01f0f5cwgg3x3zmu	\N	Scolarité	1000.00
cmsrm5p3x01f6f5cww7pfnmn2	cmsrm5p3x01f4f5cw1amfbbw2	\N	Scolarité	1000.00
cmsrm5p4201faf5cwkwsk3eyj	cmsrm5p4201f8f5cw9o6oi9rt	\N	Scolarité	1000.00
cmsrm6yuc01fhf5cwjkda1kkg	cmsrm6yuc01fff5cwcizunxug	\N	Scolarité	1000.00
cmsrm6yuo01flf5cwl6eva7zf	cmsrm6yuo01fjf5cweh7iibd8	\N	Scolarité	1000.00
cmsrm6yuu01fpf5cw7mqgk63l	cmsrm6yuu01fnf5cwc694v540	\N	Scolarité	1000.00
cmsrm6yv001ftf5cwz6l38qey	cmsrm6yv001frf5cw5f4wp7ye	\N	Scolarité	1000.00
cmsrm6yv701fxf5cwbr73zfgg	cmsrm6yv601fvf5cw388o75oa	\N	Scolarité	1000.00
cmsrm6yvc01g1f5cw8igs8p87	cmsrm6yvc01fzf5cwa5fafkar	\N	Scolarité	1000.00
cmsrm6yvi01g5f5cw4j8fk1kw	cmsrm6yvi01g3f5cwdku8l8en	\N	Scolarité	1000.00
cmsrm6yvo01g9f5cwh5ob56vv	cmsrm6yvo01g7f5cwnfh6f0hn	\N	Scolarité	1000.00
cmsrm6yvs01gdf5cwl97ymuac	cmsrm6yvs01gbf5cwnffsliec	\N	Scolarité	1000.00
cmsrm6yvy01ghf5cwacp61k9q	cmsrm6yvx01gff5cwbe44dtvh	\N	Scolarité	1000.00
cmsrm7b9701gof5cwv0nq5scg	cmsrm7b9601gmf5cwxdwda1we	\N	Scolarité	1100.00
cmsrm7b9f01gsf5cwie1msys9	cmsrm7b9f01gqf5cw7fh5dbjk	\N	Scolarité	1100.00
cmsrm7b9l01gwf5cwqvhf2ua7	cmsrm7b9l01guf5cwzv5m7bhc	\N	Scolarité	1100.00
cmsrm7b9q01h0f5cwvk6qloht	cmsrm7b9q01gyf5cwmmsoa19k	\N	Scolarité	1100.00
cmsrm7b9v01h4f5cwef5jiooh	cmsrm7b9v01h2f5cwjxbvsr41	\N	Scolarité	1100.00
cmsrm7ba101h8f5cw07f1yal4	cmsrm7ba001h6f5cwjwr15vm8	\N	Scolarité	1100.00
cmsrm7ba601hcf5cwfaguimg5	cmsrm7ba601haf5cwozb769t1	\N	Scolarité	1100.00
cmsrm7bab01hgf5cwzm35drmj	cmsrm7bab01hef5cwp5kc1mt8	\N	Scolarité	1100.00
cmsrm7bag01hkf5cwii6qtgju	cmsrm7baf01hif5cwrcb3ma30	\N	Scolarité	1100.00
cmsrm7bak01hof5cwwrqpmq6a	cmsrm7bak01hmf5cwdiyr68lk	\N	Scolarité	1100.00
\.


--
-- Data for Name: employee_availability; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employee_availability (id, "schoolId", "employeeId", "academicYearId", weekday, "startTime", "endTime", note, "createdAt", "updatedAt") FROM stdin;
cmsrj14ez00dwyke3chgm84wo	cms9amf4v00028dv2ukwnqwnv	cmsrj14dj00dsyke3a1k9ayme	cms9cgdpo0001cqws38whhybl	2	08:00	12:00	\N	2026-08-13 13:01:07.356	2026-08-13 13:01:07.356
cmsrj14ez00dxyke3mynq26kl	cms9amf4v00028dv2ukwnqwnv	cmsrj14dj00dsyke3a1k9ayme	cms9cgdpo0001cqws38whhybl	4	08:00	12:00	\N	2026-08-13 13:01:07.356	2026-08-13 13:01:07.356
cmsrj14hf00e3yke33y04e0kk	cms9amf4v00028dv2ukwnqwnv	cmsrj14g900dzyke3b32lu26x	cms9cgdpo0001cqws38whhybl	1	14:00	18:00	\N	2026-08-13 13:01:07.443	2026-08-13 13:01:07.443
cmsrj14hf00e4yke37c5wfmld	cms9amf4v00028dv2ukwnqwnv	cmsrj14g900dzyke3b32lu26x	cms9cgdpo0001cqws38whhybl	3	14:00	18:00	\N	2026-08-13 13:01:07.443	2026-08-13 13:01:07.443
cmsrj14hf00e5yke39wmvf3zp	cms9amf4v00028dv2ukwnqwnv	cmsrj14g900dzyke3b32lu26x	cms9cgdpo0001cqws38whhybl	5	14:00	18:00	\N	2026-08-13 13:01:07.443	2026-08-13 13:01:07.443
cmsrlkp1n00ztf5cwjeut5yd5	cms9amf4v00028dv2ukwnqwnv	cmsrlkozk00zof5cw3t7bjicw	cms9cgdpo0001cqws38whhybl	2	08:00	12:00	\N	2026-08-13 14:12:19.787	2026-08-13 14:12:19.787
cmsrlkp1n00zuf5cwlkk2dw69	cms9amf4v00028dv2ukwnqwnv	cmsrlkozk00zof5cw3t7bjicw	cms9cgdpo0001cqws38whhybl	4	08:00	12:00	\N	2026-08-13 14:12:19.787	2026-08-13 14:12:19.787
\.


--
-- Data for Name: employee_contracts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employee_contracts (id, "schoolId", "employeeId", kind, "startDate", "endDate", "weeklyHours", "maxHoursPerDay", note, "createdAt", "updatedAt") FROM stdin;
cmsrgta0b0039xskcvg439sg5	cms9amf4v00028dv2ukwnqwnv	cmsrgsn7l0037xskc6dwj209b	cdi	2026-08-13 00:00:00	\N	44	8	\N	2026-08-13 11:59:02.123	2026-08-13 11:59:02.123
cmsrixx5x00cbyke3al9r6m9d	cms9amf4v00028dv2ukwnqwnv	cmsrix50700c9yke3rhvvmt3z	cdi	2026-08-13 00:00:00	\N	44	8	\N	2026-08-13 12:58:37.989	2026-08-13 12:58:37.989
cmsrj14aa00deyke30hbckjq5	cms9amf4v00028dv2ukwnqwnv	cmsrj149u00dcyke3vx8nxlmo	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 13:01:07.187	2026-08-13 13:01:59.893
cmsrj14ek00duyke3awb0uitd	cms9amf4v00028dv2ukwnqwnv	cmsrj14dj00dsyke3a1k9ayme	vacataire	2026-07-01 00:00:00	\N	8	4	\N	2026-08-13 13:01:07.34	2026-08-13 13:01:59.925
cmsrj149g00dayke3rkhbjozd	cms9amf4v00028dv2ukwnqwnv	cmsrj148q00d8yke3wghicsks	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 13:01:07.156	2026-08-13 13:01:59.954
cmsrj14d600dqyke3f88gsd14	cms9amf4v00028dv2ukwnqwnv	cmsrj14ce00doyke3ye33xkqg	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 13:01:07.29	2026-08-13 13:01:59.978
cmsrj14b400diyke3nqwmofky	cms9amf4v00028dv2ukwnqwnv	cmsrj14ao00dgyke3x2wk3vun	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 13:01:07.217	2026-08-13 13:01:59.994
cmsrj14gx00e1yke37ix7nz9c	cms9amf4v00028dv2ukwnqwnv	cmsrj14g900dzyke3b32lu26x	vacataire	2026-07-01 00:00:00	\N	8	4	\N	2026-08-13 13:01:07.426	2026-08-13 13:02:00.02
cmsrj14bz00dmyke3xw6go7s5	cms9amf4v00028dv2ukwnqwnv	cmsrj14bj00dkyke3ro7ai73f	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 13:01:07.248	2026-08-13 13:02:00.046
cmsrlkow400zff5cwaq6wk8u9	cms9amf4v00028dv2ukwnqwnv	cmsrlkov600zdf5cwkau0vw7b	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 14:12:19.588	2026-08-13 14:12:19.588
cmsrlkoye00zkf5cwt452ml3a	cms9amf4v00028dv2ukwnqwnv	cmsrlkoxw00zif5cwkt0dejzx	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 14:12:19.67	2026-08-13 14:12:19.67
cmsrlkp0g00zqf5cw11tksagd	cms9amf4v00028dv2ukwnqwnv	cmsrlkozk00zof5cw3t7bjicw	vacataire	2026-07-01 00:00:00	\N	8	4	\N	2026-08-13 14:12:19.744	2026-08-13 14:12:19.744
cmsrlkp3000zyf5cw3kpq6w30	cms9amf4v00028dv2ukwnqwnv	cmsrlkp2800zwf5cwaoqhhk3q	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 14:12:19.836	2026-08-13 14:12:19.836
cmsrlkp4x0103f5cwhlwkhnsj	cms9amf4v00028dv2ukwnqwnv	cmsrlkp4f0101f5cwe662quej	cdi	2026-07-01 00:00:00	\N	24	6	\N	2026-08-13 14:12:19.905	2026-08-13 14:12:19.905
\.


--
-- Data for Name: employee_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employee_documents (id, "schoolId", "employeeId", label, "objectKey", "fileName", "contentType", size, "uploadedById", "uploadedByLabel", "uploadedAt") FROM stdin;
docmsritcn1d1v38jao	cms9amf4v00028dv2ukwnqwnv	cmsrgsn7l0037xskc6dwj209b	CV	employees/cmsrgsn7l0037xskc6dwj209b/documents/docmsritcn1d1v38jao	CV_Hamid_Saili_FR (1).pdf	application/pdf	99303	cmshi6r190004kwhymjfpie0w	admin	2026-08-13 12:55:04.778
\.


--
-- Data for Name: employee_unites; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.employee_unites (id, "schoolId", "employeeId", "uniteId", "createdAt") FROM stdin;
cmsriybh100ccyke30rf33ghs	cms9amf4v00028dv2ukwnqwnv	cmsrix50700c9yke3rhvvmt3z	cmskwlo6n00361fltvj84yo1p	2026-08-13 12:58:56.524
cmsrj86ix00hiyke3o1ml5pnr	cms9amf4v00028dv2ukwnqwnv	cmsrj149u00dcyke3vx8nxlmo	cmskwlo6700341fltrezp3w77	2026-08-13 13:06:36.681
cmsrj8s0n00idyke3nc36llzn	cms9amf4v00028dv2ukwnqwnv	cmsrj14dj00dsyke3a1k9ayme	cmskwlo5p00321flt3zrjfasf	2026-08-13 13:07:04.534
cmsrjagwf00ieyke3rzrjebjs	cms9amf4v00028dv2ukwnqwnv	cmsrj148q00d8yke3wghicsks	cmskwlo6n00361fltvj84yo1p	2026-08-13 13:08:23.439
cmsrjlpp200nfyke3ubw0stlx	cms9amf4v00028dv2ukwnqwnv	cmsrj14g900dzyke3b32lu26x	cmskwlo5a00301flt3vt4008x	2026-08-13 13:17:08.054
cmsrlkox100zgf5cwxxu2j078	cms9amf4v00028dv2ukwnqwnv	cmsrlkov600zdf5cwkau0vw7b	cmskwlo5p00321flt3zrjfasf	2026-08-13 14:12:19.621
cmsrlkoyw00zlf5cw0wtpy7dw	cms9amf4v00028dv2ukwnqwnv	cmsrlkoxw00zif5cwkt0dejzx	cmskwlo5p00321flt3zrjfasf	2026-08-13 14:12:19.688
cmsrlkoyw00zmf5cwgi4pj985	cms9amf4v00028dv2ukwnqwnv	cmsrlkoxw00zif5cwkt0dejzx	cmskwlo5a00301flt3vt4008x	2026-08-13 14:12:19.688
cmsrlkp0z00zrf5cwgluaw3lo	cms9amf4v00028dv2ukwnqwnv	cmsrlkozk00zof5cw3t7bjicw	cmskwlo6700341fltrezp3w77	2026-08-13 14:12:19.763
cmsrlkp3j00zzf5cwzx3hby20	cms9amf4v00028dv2ukwnqwnv	cmsrlkp2800zwf5cwaoqhhk3q	cmskwlo81003c1flt1tvosri0	2026-08-13 14:12:19.855
cmsrlkp5f0104f5cwybzzohmq	cms9amf4v00028dv2ukwnqwnv	cmsrlkp4f0101f5cwe662quej	cmskwlo7l003a1flt94lktm48	2026-08-13 14:12:19.923
cmsrlkp5f0105f5cwlns3gqg9	cms9amf4v00028dv2ukwnqwnv	cmsrlkp4f0101f5cwe662quej	cmskwlo6z00381flt759c1q81	2026-08-13 14:12:19.923
\.


--
-- Data for Name: end_of_year_decisions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.end_of_year_decisions (id, "schoolId", "studentId", "fromYearId", "toYearId", decision, motif, "inscriptionId", "decidedAt", "createdAt", "updatedAt", "derogationMotif", "derogationMontant", "derogationById", "derogationByLabel", "derogationAt") FROM stdin;
cmsrkuh2400bzf5cwhnifrfrd	cms9amf4v00028dv2ukwnqwnv	cmsrkugwv00bof5cwfdje8bj2	cms9cgdpo0001cqws38whhybl	\N	pending	\N	\N	\N	2026-08-13 13:51:56.38	2026-08-13 13:51:57.108	\N	\N	\N	\N	\N
\.


--
-- Data for Name: enrollment_objectives; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.enrollment_objectives (id, "schoolId", "academicYearId", "levelId", "targetClasses", "targetAvgPerClass", "targetHeadcount", "createdAt", "updatedAt") FROM stdin;
cmsreqbry00f214mrh73d3wsz	cms9amf4v00028dv2ukwnqwnv	cmsala587000hlqg250f7ytcm	cmsreivmh00be14mrhqbtir6a	2	20	40	2026-08-13 11:00:45.214	2026-08-13 11:00:45.214
cmsreqnpc00gx14mrhuj1nbgt	cms9amf4v00028dv2ukwnqwnv	cmsala587000hlqg250f7ytcm	cmsrej8e300bg14mr9ebfe6c5	2	20	40	2026-08-13 11:01:00.671	2026-08-13 11:01:00.671
cmsreqvj500ht14mraspa0m81	cms9amf4v00028dv2ukwnqwnv	cmsala587000hlqg250f7ytcm	cmsrejpa100bi14mr63n349g5	1	30	30	2026-08-13 11:01:10.817	2026-08-13 11:01:10.817
cmsrer8qw00ip14mrffhbmu2y	cms9amf4v00028dv2ukwnqwnv	cmsala587000hlqg250f7ytcm	cmsrek4hw00bk14mr5jk76k9m	3	20	60	2026-08-13 11:01:27.944	2026-08-13 11:01:27.944
cmsrergst00jl14mrwq2tukck	cms9amf4v00028dv2ukwnqwnv	cmsala587000hlqg250f7ytcm	cmsrekmcw00bm14mr4rv7t04c	3	20	60	2026-08-13 11:01:38.381	2026-08-13 11:01:38.381
\.


--
-- Data for Name: periods; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.periods (id, "academicYearId", type, label, "startDate", "endDate", "order", "createdAt", "updatedAt", cycle) FROM stdin;
cmsrem39500c014mr0yo58h8v	cmsala587000hlqg250f7ytcm	Semestre	Semestre 1	2027-09-01 00:00:00	2028-01-31 00:00:00	1	2026-08-13 10:57:27.545	2026-08-13 15:35:37.606	Primaire
cmsrem39r00c214mrnkfqs6g8	cmsala587000hlqg250f7ytcm	Semestre	Semestre 2	2028-02-01 00:00:00	2028-06-30 00:00:00	2	2026-08-13 10:57:27.567	2026-08-13 15:35:37.61	Primaire
cmsrem3ab00c414mrdlp6j5gv	cmsala587000hlqg250f7ytcm	Trimestre	Trimestre 1	2027-09-01 00:00:00	2028-01-31 00:00:00	1	2026-08-13 10:57:27.586	2026-08-13 15:35:37.616	Préscolaire
cmsrem3am00c614mrgyitw0sq	cmsala587000hlqg250f7ytcm	Trimestre	Trimestre 2	2028-02-01 00:00:00	2028-04-30 00:00:00	2	2026-08-13 10:57:27.598	2026-08-13 15:35:37.62	Préscolaire
cmsremy0x00da14mrq1njq72e	cmsala587000hlqg250f7ytcm	Trimestre	Trimestre 3	2028-05-01 00:00:00	2028-06-30 00:00:00	3	2026-08-13 10:58:07.425	2026-08-13 15:35:37.623	Préscolaire
cmsrem3bf00c814mrq81kkffu	cms9cgdpo0001cqws38whhybl	Semestre	Semestre 1	2026-09-01 00:00:00	2027-01-31 00:00:00	1	2026-08-13 10:57:27.626	2026-08-13 15:35:37.633	Primaire
cmsrem3bp00ca14mr8unkaher	cms9cgdpo0001cqws38whhybl	Semestre	Semestre 2	2027-02-01 00:00:00	2027-06-30 00:00:00	2	2026-08-13 10:57:27.637	2026-08-13 15:35:37.637	Primaire
cmsrem3c500cc14mrjyr2x9qo	cms9cgdpo0001cqws38whhybl	Trimestre	Trimestre 1	2026-09-01 00:00:00	2027-01-31 00:00:00	1	2026-08-13 10:57:27.652	2026-08-13 15:35:37.642	Préscolaire
cmsrem3cf00ce14mrqfvrwoy0	cms9cgdpo0001cqws38whhybl	Trimestre	Trimestre 2	2027-02-01 00:00:00	2027-04-30 00:00:00	2	2026-08-13 10:57:27.663	2026-08-13 15:35:37.646	Préscolaire
cmsremy0i00d414mr39rmam7u	cms9cgdpo0001cqws38whhybl	Trimestre	Trimestre 3	2027-05-01 00:00:00	2027-06-30 00:00:00	3	2026-08-13 10:58:07.41	2026-08-13 15:35:37.65	Préscolaire
cmsrem3d600cg14mrdcxv26fx	cms9amfg8000f8dv2umyctbja	Semestre	Semestre 1	2025-09-01 00:00:00	2026-01-31 00:00:00	1	2026-08-13 10:57:27.69	2026-08-13 15:35:37.658	Primaire
cmsrem3dg00ci14mrb2wug69o	cms9amfg8000f8dv2umyctbja	Semestre	Semestre 2	2026-02-01 00:00:00	2026-06-30 00:00:00	2	2026-08-13 10:57:27.7	2026-08-13 15:35:37.662	Primaire
cmsrem3du00ck14mr7beybnak	cms9amfg8000f8dv2umyctbja	Trimestre	Trimestre 1	2025-09-01 00:00:00	2026-01-31 00:00:00	1	2026-08-13 10:57:27.714	2026-08-13 15:35:37.667	Préscolaire
cmsrem3e600cm14mrlcjregue	cms9amfg8000f8dv2umyctbja	Trimestre	Trimestre 2	2026-02-01 00:00:00	2026-04-30 00:00:00	2	2026-08-13 10:57:27.726	2026-08-13 15:35:37.672	Préscolaire
cmsremy0300cy14mrq68pibon	cms9amfg8000f8dv2umyctbja	Trimestre	Trimestre 3	2026-05-01 00:00:00	2026-06-30 00:00:00	3	2026-08-13 10:58:07.396	2026-08-13 15:35:37.675	Préscolaire
\.


--
-- Data for Name: subjects; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.subjects (id, "schoolId", "uniteId", ref, "labelFr", "labelAr", "labelMassar", "isPrincipale", "order", "isActive", "createdAt", "updatedAt") FROM stdin;
cmskwlo92003f1flt918msrjg	cms9amf4v00028dv2ukwnqwnv	cmskwlo5a00301flt3vt4008x	21	التزكية (القرآن الكريم)	التزكية (القرآن الكريم)	التزكية (القرآن الكريم)	t	10	t	2026-08-08 21:46:37.958	2026-08-08 21:46:37.958
cmskwlo9h003i1flthyu7f7qk	cms9amf4v00028dv2ukwnqwnv	cmskwlo5a00301flt3vt4008x	22	الاقتداء (السيرة النبوية)	الاقتداء (السيرة النبوية)	الاقتداء (السيرة النبوية)	f	20	t	2026-08-08 21:46:37.973	2026-08-08 21:46:37.973
cmskwlo9u003l1fltzx1wvzun	cms9amf4v00028dv2ukwnqwnv	cmskwlo5a00301flt3vt4008x	23	الاستجابة (العبادات)	الاستجابة (العبادات)	الاستجابة (العبادات)	f	30	t	2026-08-08 21:46:37.986	2026-08-08 21:46:37.986
cmskwloaf003o1fltdbubsfja	cms9amf4v00028dv2ukwnqwnv	cmskwlo5a00301flt3vt4008x	24	القسط (المعاملات)	القسط (المعاملات)	القسط (المعاملات)	f	40	t	2026-08-08 21:46:38.007	2026-08-08 21:46:38.007
cmskwloaw003r1fltukvq8wcv	cms9amf4v00028dv2ukwnqwnv	cmskwlo5p00321flt3zrjfasf	25	القراءة	القراءة	القراءة	t	10	t	2026-08-08 21:46:38.025	2026-08-08 21:46:38.025
cmskwlobd003u1flt7fotwojl	cms9amf4v00028dv2ukwnqwnv	cmskwlo5p00321flt3zrjfasf	26	الظواهر اللغوية	الظواهر اللغوية	الظواهر اللغوية	f	20	t	2026-08-08 21:46:38.041	2026-08-08 21:46:38.041
cmskwlobt003x1fltfnkn7ka9	cms9amf4v00028dv2ukwnqwnv	cmskwlo5p00321flt3zrjfasf	27	التعبير الكتابي	التعبير الكتابي	التعبير الكتابي	f	30	t	2026-08-08 21:46:38.058	2026-08-08 21:46:38.058
cmskwloc900401flttnzqcz29	cms9amf4v00028dv2ukwnqwnv	cmskwlo5p00321flt3zrjfasf	28	الإملاء	الإملاء	الإملاء	f	40	t	2026-08-08 21:46:38.073	2026-08-08 21:46:38.073
cmskwloct00431fltvqfl7etz	cms9amf4v00028dv2ukwnqwnv	cmskwlo5p00321flt3zrjfasf	29	التطبيقات الكتابية	التطبيقات الكتابية	التطبيقات الكتابية	f	50	t	2026-08-08 21:46:38.093	2026-08-08 21:46:38.093
cmskwlodn00461fltlk6bqdd6	cms9amf4v00028dv2ukwnqwnv	cmskwlo6700341fltrezp3w77	30	Lecture	\N	Lecture	t	10	t	2026-08-08 21:46:38.123	2026-08-08 21:46:38.123
cmskwloe400491flteg8wnyns	cms9amf4v00028dv2ukwnqwnv	cmskwlo6700341fltrezp3w77	31	Grammaire / Conjugaison	\N	Grammaire / Conjugaison	f	20	t	2026-08-08 21:46:38.141	2026-08-08 21:46:38.141
cmskwloej004c1flt81fglthv	cms9amf4v00028dv2ukwnqwnv	cmskwlo6700341fltrezp3w77	32	Orthographe / Dictée	\N	Orthographe / Dictée	f	30	t	2026-08-08 21:46:38.155	2026-08-08 21:46:38.155
cmskwlof1004f1fltnbrgkt0i	cms9amf4v00028dv2ukwnqwnv	cmskwlo6700341fltrezp3w77	33	Expression écrite	\N	Expression écrite	f	40	t	2026-08-08 21:46:38.174	2026-08-08 21:46:38.174
cmskwlofh004i1flt0qnyij87	cms9amf4v00028dv2ukwnqwnv	cmskwlo6700341fltrezp3w77	34	Communication orale	\N	Communication orale	f	50	t	2026-08-08 21:46:38.19	2026-08-08 21:46:38.19
cmskwlog0004l1fltvy49a7km	cms9amf4v00028dv2ukwnqwnv	cmskwlo6n00361fltvj84yo1p	35	Numération / Opérations	\N	Numération / Opérations	t	10	t	2026-08-08 21:46:38.208	2026-08-08 21:46:38.208
cmskwlogu004o1fltfohz8jj7	cms9amf4v00028dv2ukwnqwnv	cmskwlo6n00361fltvj84yo1p	36	Géométrie	\N	Géométrie	f	20	t	2026-08-08 21:46:38.239	2026-08-08 21:46:38.239
cmskwloh7004r1fltg7jkwfj7	cms9amf4v00028dv2ukwnqwnv	cmskwlo6n00361fltvj84yo1p	37	Mesures	\N	Mesures	f	30	t	2026-08-08 21:46:38.251	2026-08-08 21:46:38.251
cmskwloht004u1fltct6vsspy	cms9amf4v00028dv2ukwnqwnv	cmskwlo6n00361fltvj84yo1p	38	Organisation des données	\N	Organisation des données	f	40	t	2026-08-08 21:46:38.273	2026-08-08 21:46:38.273
cmskwloi8004x1flttwc2201a	cms9amf4v00028dv2ukwnqwnv	cmskwlo6z00381flt759c1q81	39	النشاط العلمي	النشاط العلمي	النشاط العلمي	t	10	t	2026-08-08 21:46:38.289	2026-08-08 21:46:38.289
cmskwloip00501fltawzq48xu	cms9amf4v00028dv2ukwnqwnv	cmskwlo7l003a1flt94lktm48	40	Arts plastiques	\N	Arts plastiques	t	10	t	2026-08-08 21:46:38.305	2026-08-08 21:46:38.305
cmskwloj600531flt0040318r	cms9amf4v00028dv2ukwnqwnv	cmskwlo7l003a1flt94lktm48	41	Éducation musicale	\N	Éducation musicale	f	20	t	2026-08-08 21:46:38.322	2026-08-08 21:46:38.322
cmskwlojh00561fltyb0zemnz	cms9amf4v00028dv2ukwnqwnv	cmskwlo81003c1flt1tvosri0	42	Éducation physique et sportive	\N	Éducation physique et sportive	t	10	t	2026-08-08 21:46:38.333	2026-08-08 21:46:38.333
\.


--
-- Data for Name: evaluations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.evaluations (id, "schoolId", "academicYearId", "classId", "classLabel", "uniteId", "uniteLabel", "uniteColorBg", "periodId", kind, date, "startTime", duration, title, description, state, "teacherId", "teacherLabel", "decidedById", "decidedByLabel", "decidedAt", "decisionNote", "createdById", "createdAt", "updatedAt", "createdByLabel", "subjectId", "subjectLabel") FROM stdin;
\.


--
-- Data for Name: evaluation_notes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.evaluation_notes (id, "schoolId", "evaluationId", "studentId", "enrollmentId", value, absent, appreciation, "copiePath", "copieName", "savedById", "savedByLabel", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: expense_rubriques; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.expense_rubriques (id, "schoolId", category, name, "isActive", "createdAt", "updatedAt", color, icon, "parentId", "order") FROM stdin;
cmsrn8nfi00251481d6bqtq5g	cms9amf4v00028dv2ukwnqwnv	FONCTIONNEMENT	Salaires des enseignants permanents	t	2026-08-13 14:58:57.054	2026-08-13 14:58:57.054	#ea580c	\N	\N	0
cmsrn98qg00271481tl6kua5e	cms9amf4v00028dv2ukwnqwnv	FONCTIONNEMENT	Salaires des enseignants vacataires	t	2026-08-13 14:59:24.663	2026-08-13 14:59:24.663	#ea580c	\N	\N	0
\.


--
-- Data for Name: expenses; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.expenses (id, "schoolId", category, "rubriqueId", "rubriqueLabel", amount, "spentAt", method, reference, note, "createdAt", "updatedAt", label, supplier, "invoiceNumber", "academicYearId", "createdById", "createdByLabel", state, "decidedById", "decidedByLabel", "decidedAt", "decisionNote") FROM stdin;
cmsroglkj0041exp00hltl1hl	cms9amf4v00028dv2ukwnqwnv	FONCTIONNEMENT	\N	\N	800.00	2026-08-13 15:33:07.507	cash	\N	\N	2026-08-13 15:33:07.507	2026-08-13 15:33:27.602	Nettoyage des vitres	\N	\N	\N	cmshi6r190004kwhymjfpie0w	admin	approved	cmshi6r190004kwhymjfpie0w	admin	2026-08-13 15:33:27.601	VU
\.


--
-- Data for Name: expense_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.expense_documents (id, "schoolId", "expenseId", label, "objectKey", "fileName", "contentType", size, "uploadedById", "uploadedByLabel", "uploadedAt") FROM stdin;
\.


--
-- Data for Name: facture_lines; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.facture_lines (id, "factureId", "serviceId", label, amount, obligatoire, period) FROM stdin;
cmsrjvwl700o7yke35ba25e2z	cmsrjvwl700o5yke3csuqf7ou	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrjvwl700o8yke3g6ii69ug	cmsrjvwl700o5yke3csuqf7ou	cmsreu3pd00kt14mrqgonnlip	Transport	500.00	f	\N
cmsrjvwl700o9yke3l63cyyei	cmsrjvwl700o5yke3csuqf7ou	\N	Scolarité — septembre 2026	1300.00	t	2026-09-01 00:00:00
cmsrjvwl700oayke344ej8ltn	cmsrjvwl700o5yke3csuqf7ou	\N	Remise — Remise Fratrie 100DH	-100.00	f	\N
cmsrkfj5e00wyyke3j1it2u6g	cmsrkfj5e00wwyke34wb3lmag	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrkfj5e00wzyke33m81fsvb	cmsrkfj5e00wwyke34wb3lmag	cmsreu3pd00kt14mrqgonnlip	Transport	500.00	f	\N
cmsrkfj5e00x0yke3bwq2xf2a	cmsrkfj5e00wwyke34wb3lmag	\N	Scolarité — septembre 2026	1400.00	t	2026-09-01 00:00:00
cmsrkfj5e00x1yke37aohxi6k	cmsrkfj5e00wwyke34wb3lmag	\N	Scolarité — juin 2027	1400.00	t	2027-06-01 00:00:00
cmsrkj3id0103yke3apy2rzft	cmsrkj3ic0101yke3vnxbf89o	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrkj3id0104yke3prosm6wh	cmsrkj3ic0101yke3vnxbf89o	cmsreu3pd00kt14mrqgonnlip	Transport	500.00	f	\N
cmsrkj3id0105yke33m6xuyxp	cmsrkj3ic0101yke3vnxbf89o	\N	Scolarité — septembre 2026	1400.00	t	2026-09-01 00:00:00
cmsrkj3id0106yke3yw5laqez	cmsrkj3ic0101yke3vnxbf89o	\N	Scolarité — juin 2027	1400.00	t	2027-06-01 00:00:00
cmsrkt2vx003wf5cwdgnt3jm9	cmsrkt2vx003uf5cwrcqy1py0	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt2vx003xf5cwkhi3zv1l	cmsrkt2vx003uf5cwrcqy1py0	\N	Scolarité — 1er mois (juillet 2026)	1000.00	t	\N
cmsrkt2vx003yf5cwby7rs9ll	cmsrkt2vx003uf5cwrcqy1py0	\N	Scolarité — dernier mois (juin 2027)	1000.00	t	\N
cmsrkt2zg0043f5cwchhc9p1h	cmsrkt2zg0041f5cw1c8mzg49	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt2zg0044f5cwi6s7ymhm	cmsrkt2zg0041f5cw1c8mzg49	\N	Scolarité — 1er mois (juillet 2026)	1000.00	t	\N
cmsrkt2zg0045f5cwoq84c0l1	cmsrkt2zg0041f5cw1c8mzg49	\N	Scolarité — dernier mois (juin 2027)	1000.00	t	\N
cmsrkt323004af5cwvxdqo1ls	cmsrkt3230048f5cwp1hzehsd	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt323004bf5cwcewtp1ze	cmsrkt3230048f5cwp1hzehsd	\N	Scolarité — 1er mois (juillet 2026)	1100.00	t	\N
cmsrkt323004cf5cwdsmolexz	cmsrkt3230048f5cwp1hzehsd	\N	Scolarité — dernier mois (juin 2027)	1100.00	t	\N
cmsrkt34x004hf5cwc8yz3ll6	cmsrkt34x004ff5cwo2cc0g23	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt34x004if5cwsb4uuuvr	cmsrkt34x004ff5cwo2cc0g23	\N	Scolarité — 1er mois (juillet 2026)	1100.00	t	\N
cmsrkt34x004jf5cwt6ivhham	cmsrkt34x004ff5cwo2cc0g23	\N	Scolarité — dernier mois (juin 2027)	1100.00	t	\N
cmsrkt36p004of5cws6j8bvh2	cmsrkt36p004mf5cwzu6qi53z	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt36p004pf5cwavv3bd5b	cmsrkt36p004mf5cwzu6qi53z	\N	Scolarité — 1er mois (juillet 2026)	1100.00	t	\N
cmsrkt36p004qf5cwkpunf66z	cmsrkt36p004mf5cwzu6qi53z	\N	Scolarité — dernier mois (juin 2027)	1100.00	t	\N
cmsrkt38z004vf5cwg8quvs18	cmsrkt38z004tf5cw8abtxpa6	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt38z004wf5cwtld4lwtp	cmsrkt38z004tf5cw8abtxpa6	\N	Scolarité — 1er mois (juillet 2026)	1200.00	t	\N
cmsrkt38z004xf5cwxq4mzt7y	cmsrkt38z004tf5cw8abtxpa6	\N	Scolarité — dernier mois (juin 2027)	1200.00	t	\N
cmsrkt3b60052f5cwsmh9q1zt	cmsrkt3b60050f5cwr96h4ylb	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt3b60053f5cww59ukk9e	cmsrkt3b60050f5cwr96h4ylb	\N	Scolarité — 1er mois (juillet 2026)	1200.00	t	\N
cmsrkt3b60054f5cw219z43da	cmsrkt3b60050f5cwr96h4ylb	\N	Scolarité — dernier mois (juin 2027)	1200.00	t	\N
cmsrkt3cy0059f5cwkbu63owt	cmsrkt3cy0057f5cwdur65231	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt3cy005af5cw8fmv9032	cmsrkt3cy0057f5cwdur65231	\N	Scolarité — 1er mois (juillet 2026)	1200.00	t	\N
cmsrkt3cy005bf5cwwdrxbo13	cmsrkt3cy0057f5cwdur65231	\N	Scolarité — dernier mois (juin 2027)	1200.00	t	\N
cmsrkt3eg005gf5cwe17o0zpw	cmsrkt3eg005ef5cws9iqz2i4	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrkt3eg005hf5cwwr6b07oe	cmsrkt3eg005ef5cws9iqz2i4	\N	Scolarité — 1er mois (juillet 2026)	1300.00	t	\N
cmsrkt3eg005if5cwxeppvxjj	cmsrkt3eg005ef5cws9iqz2i4	\N	Scolarité — dernier mois (juin 2027)	1300.00	t	\N
cmsrkt3g1005nf5cw1m8p137g	cmsrkt3g1005lf5cw6o3zmhwt	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrkt3g1005of5cwtxpivmmh	cmsrkt3g1005lf5cw6o3zmhwt	\N	Scolarité — 1er mois (juillet 2026)	1300.00	t	\N
cmsrkt3g1005pf5cw42ivtgme	cmsrkt3g1005lf5cw6o3zmhwt	\N	Scolarité — dernier mois (juin 2027)	1300.00	t	\N
cmsrkt3j7005uf5cw53x9hj9f	cmsrkt3j7005sf5cwxvkjulx9	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrkt3j7005vf5cw38npedum	cmsrkt3j7005sf5cwxvkjulx9	\N	Scolarité — 1er mois (juillet 2026)	1300.00	t	\N
cmsrkt3j8005wf5cwlr36wi4p	cmsrkt3j7005sf5cwxvkjulx9	\N	Scolarité — dernier mois (juin 2027)	1300.00	t	\N
cmsrkt3lh0061f5cw8h9vufsz	cmsrkt3lg005zf5cwj0cm9kpb	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1200.00	t	\N
cmsrkt3lh0062f5cwtlf19a6x	cmsrkt3lg005zf5cwj0cm9kpb	\N	Scolarité — 1er mois (juillet 2026)	1400.00	t	\N
cmsrkt3lh0063f5cwn5fscbb4	cmsrkt3lg005zf5cwj0cm9kpb	\N	Scolarité — dernier mois (juin 2027)	1400.00	t	\N
cmsrkt3n70068f5cwxsogpc77	cmsrkt3n70066f5cw3y3vlj6c	cmsreszoc00kh14mrpw12pyj4	Frais d'inscription	1000.00	t	\N
cmsrkt3n70069f5cwgdqhr9uw	cmsrkt3n70066f5cw3y3vlj6c	\N	Scolarité — 1er mois (juillet 2026)	1000.00	t	\N
cmsrkt3n7006af5cwtvmv84yi	cmsrkt3n70066f5cw3y3vlj6c	\N	Scolarité — dernier mois (juin 2027)	1000.00	t	\N
cmsrkugvs00bjf5cwhbdarm0n	cmsrkugvs00bhf5cwsejs1sdd	cmsrkugow00azf5cwlvf9jwrh	ZZ-DEPART Scolarité A	3000.00	t	\N
\.


--
-- Data for Name: grille_tarifs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.grille_tarifs (id, "schoolId", "serviceId", "levelId", price, obligatoire, "createdAt", "updatedAt") FROM stdin;
cmsrkugqt00b3f5cwnl7p6zz5	cms9amf4v00028dv2ukwnqwnv	cmsrkugow00azf5cwlvf9jwrh	cmsrkugne00awf5cwk6hqwb86	3000.00	t	2026-08-13 13:51:55.973	2026-08-13 13:51:55.973
cmsrkugr700b5f5cwzefurl52	cms9amf4v00028dv2ukwnqwnv	cmsrkugq000b1f5cwv61j0khv	cmsrkugo000axf5cw4hrb81ok	4000.00	t	2026-08-13 13:51:55.987	2026-08-13 13:51:55.987
cmsreszou00kj14mrnlyyopg3	cms9amf4v00028dv2ukwnqwnv	cmsreszoc00kh14mrpw12pyj4	cmsreivmh00be14mrhqbtir6a	1000.00	t	2026-08-13 11:02:49.518	2026-08-13 11:02:49.518
cmsreszp500kl14mrjm4itk5t	cms9amf4v00028dv2ukwnqwnv	cmsreszoc00kh14mrpw12pyj4	cmsrej8e300bg14mr9ebfe6c5	1000.00	t	2026-08-13 11:02:49.529	2026-08-13 11:02:49.529
cmsreszpf00kn14mrlute13hd	cms9amf4v00028dv2ukwnqwnv	cmsreszoc00kh14mrpw12pyj4	cmsrejpa100bi14mr63n349g5	1000.00	t	2026-08-13 11:02:49.539	2026-08-13 11:02:49.539
cmsreszpn00kp14mr2d3xexkl	cms9amf4v00028dv2ukwnqwnv	cmsreszoc00kh14mrpw12pyj4	cmsrek4hw00bk14mr5jk76k9m	1200.00	t	2026-08-13 11:02:49.547	2026-08-13 11:02:49.547
cmsreszpv00kr14mrgpa2u3qe	cms9amf4v00028dv2ukwnqwnv	cmsreszoc00kh14mrpw12pyj4	cmsrekmcw00bm14mr4rv7t04c	1200.00	t	2026-08-13 11:02:49.555	2026-08-13 11:02:49.555
cmsreu3qc00kv14mr7fkl3lc4	cms9amf4v00028dv2ukwnqwnv	cmsreu3pd00kt14mrqgonnlip	cmsreivmh00be14mrhqbtir6a	500.00	f	2026-08-13 11:03:41.412	2026-08-13 11:03:41.412
cmsreu3qu00kx14mrraxigfef	cms9amf4v00028dv2ukwnqwnv	cmsreu3pd00kt14mrqgonnlip	cmsrej8e300bg14mr9ebfe6c5	500.00	f	2026-08-13 11:03:41.43	2026-08-13 11:03:41.43
cmsreu3r200kz14mrg4g0foe5	cms9amf4v00028dv2ukwnqwnv	cmsreu3pd00kt14mrqgonnlip	cmsrejpa100bi14mr63n349g5	500.00	f	2026-08-13 11:03:41.438	2026-08-13 11:03:41.438
cmsreu3rb00l114mr0wxkek33	cms9amf4v00028dv2ukwnqwnv	cmsreu3pd00kt14mrqgonnlip	cmsrek4hw00bk14mr5jk76k9m	500.00	f	2026-08-13 11:03:41.447	2026-08-13 11:03:41.447
cmsreu3ri00l314mrawy7t1av	cms9amf4v00028dv2ukwnqwnv	cmsreu3pd00kt14mrqgonnlip	cmsrekmcw00bm14mr4rv7t04c	500.00	f	2026-08-13 11:03:41.454	2026-08-13 11:03:41.454
\.


--
-- Data for Name: inscription_discounts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inscription_discounts (id, "inscriptionId", "discountId", "serviceId", label, type, value, tier, note, recurrence, "startPeriod", "endPeriod", "createdAt", "updatedAt") FROM stdin;
cmsrjvwjy00o2yke38sbm9uge	cmsrjun2u00o0yke3a3327j3w	cmsrexnp100ln14mr84tpm0ff	\N	Remise Fratrie 100DH	fixed	100.00	standard	\N	monthly	2026-09-01 00:00:00	\N	2026-08-13 13:25:03.502	2026-08-13 13:25:03.699
\.


--
-- Data for Name: inscription_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inscription_documents (id, "inscriptionId", "documentTypeId", "objectKey", "fileName", "contentType", size, "uploadedAt") FROM stdin;
cmsrjwddq00qwyke3otbllrtt	cmsrjun2u00o0yke3a3327j3w	cmsrgg47u0023xskcw81v9i7v	inscriptions/cmsrjun2u00o0yke3a3327j3w/docs/cmsrgg47u0023xskcw81v9i7v	screencapture-boti-education-p-jeancocteau-admin-encaissements-2026-08-06-18_40_52.png	image/png	1103956	2026-08-13 13:25:25.31
cmsrjwhjw00qyyke3nyy2brcj	cmsrjun2u00o0yke3a3327j3w	cmsrgh76i0025xskcpbcur66o	inscriptions/cmsrjun2u00o0yke3a3327j3w/docs/cmsrgh76i0025xskcpbcur66o	Nouveau Document texte.txt	text/plain	210	2026-08-13 13:25:30.716
cmsrkh73000zdyke31m2kjere	cmsrkbpfe00wtyke3qqshboo9	cmsrgg47u0023xskcw81v9i7v	inscriptions/cmsrkbpfe00wtyke3qqshboo9/docs/cmsrgg47u0023xskcw81v9i7v	Nouveau Document texte.txt	text/plain	210	2026-08-13 13:41:36.924
cmsrkhb2p00zfyke3ol7vg0xj	cmsrkbpfe00wtyke3qqshboo9	cmsrgh76i0025xskcpbcur66o	inscriptions/cmsrkbpfe00wtyke3qqshboo9/docs/cmsrgh76i0025xskcpbcur66o	Nouveau Document texte.txt	text/plain	210	2026-08-13 13:41:42.097
cmsrkjlvq012iyke3x9zac6nk	cmsrkbpf500wryke33eucx5q5	cmsrgg47u0023xskcw81v9i7v	inscriptions/cmsrkbpf500wryke33eucx5q5/docs/cmsrgg47u0023xskcw81v9i7v	Nouveau Document texte.txt	text/plain	210	2026-08-13 13:43:29.414
cmsrkjp3u012kyke30itpbxcf	cmsrkbpf500wryke33eucx5q5	cmsrgh76i0025xskcpbcur66o	inscriptions/cmsrkbpf500wryke33eucx5q5/docs/cmsrgh76i0025xskcpbcur66o	Nouveau Document texte.txt	text/plain	210	2026-08-13 13:43:33.594
\.


--
-- Data for Name: inscription_services; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inscription_services (id, "inscriptionId", "serviceId", obligatoire, "createdAt") FROM stdin;
cmsrjvwll00obyke3ket110ky	cmsrjun2u00o0yke3a3327j3w	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:25:03.561
cmsrjvwll00ocyke3mo40vikk	cmsrjun2u00o0yke3a3327j3w	cmsreu3pd00kt14mrqgonnlip	f	2026-08-13 13:25:03.561
cmsrkfj5w00x2yke3y0k1ftqh	cmsrkbpfe00wtyke3qqshboo9	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:40:19.269
cmsrkfj5w00x3yke3mlppytzp	cmsrkbpfe00wtyke3qqshboo9	cmsreu3pd00kt14mrqgonnlip	f	2026-08-13 13:40:19.269
cmsrkj3ik0107yke3m6by38pb	cmsrkbpf500wryke33eucx5q5	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:43:05.612
cmsrkj3ik0108yke3iigcb28k	cmsrkbpf500wryke33eucx5q5	cmsreu3pd00kt14mrqgonnlip	f	2026-08-13 13:43:05.612
cmsrkt29j000vf5cw5a6jr96u	cmsrkpray013wyke3um49wolc	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:50.552
cmsrkt2ia002nf5cwj2pmz4pd	cmsrkt2i5002mf5cwwf8sx6u7	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:50.867
cmsrkt2jz002rf5cwzg08we18	cmsrkt2jw002qf5cwcyvcyz02	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:50.927
cmsrkt2k5002uf5cw1qj1vx5g	cmsrkt2k2002tf5cw2oi628jn	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:50.934
cmsrkt2lf002yf5cwororo9t4	cmsrkt2lc002xf5cwucbltcyj	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:50.98
cmsrkt2mk0032f5cwh92dkpot	cmsrkt2mh0031f5cw00qpla7u	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.021
cmsrkt2mr0035f5cwaign70s8	cmsrkt2mo0034f5cwk58qgmpe	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.028
cmsrkt2o30039f5cwd5evvih0	cmsrkt2o00038f5cw9xuzcirp	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.075
cmsrkt2pl003df5cwwplxwrk0	cmsrkt2pi003cf5cw1133l6a3	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.129
cmsrkt2pr003gf5cwdasajyy3	cmsrkt2pn003ff5cw6lpgf740	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.136
cmsrkt2qx003kf5cw66ebmmau	cmsrkt2qv003jf5cwutxai7fj	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.178
cmsrkt2sc003of5cwbmywot4q	cmsrkt2sa003nf5cwrxrz1e53	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.229
cmsrkt2si003rf5cwl1i01qal	cmsrkt2sf003qf5cwsoo5fmw6	cmsreszoc00kh14mrpw12pyj4	t	2026-08-13 13:50:51.235
cmsrkugu400bef5cw4j8lqhdh	cmsrkugu300bcf5cwxcgk4pps	cmsrkugow00azf5cwlvf9jwrh	t	2026-08-13 13:51:56.091
cmsrkuh0100buf5cw6xwmas7k	cmsrkugzs00btf5cwm0di9p0c	cmsrkugq000b1f5cwv61j0khv	t	2026-08-13 13:51:56.305
\.


--
-- Data for Name: justification_requests; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.justification_requests (id, "schoolId", "entryId", state, reason, "submittedById", "submittedByLabel", "submittedAt", "decidedById", "decidedByLabel", "decidedAt", "decisionNote", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: level_tuitions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.level_tuitions (id, "schoolId", "levelId", amount, "createdAt", "updatedAt") FROM stdin;
cmsreunff00l514mrudofov6l	cms9amf4v00028dv2ukwnqwnv	cmsreivmh00be14mrhqbtir6a	1000.00	2026-08-13 11:04:06.939	2026-08-13 11:04:06.939
cmsreuos500l714mro37eehjv	cms9amf4v00028dv2ukwnqwnv	cmsrej8e300bg14mr9ebfe6c5	1100.00	2026-08-13 11:04:08.693	2026-08-13 11:04:22.552
cmsreupty00l914mrr2shlfbd	cms9amf4v00028dv2ukwnqwnv	cmsrejpa100bi14mr63n349g5	1200.00	2026-08-13 11:04:10.054	2026-08-13 11:04:34.949
cmsreur2000lb14mre1b2o552	cms9amf4v00028dv2ukwnqwnv	cmsrek4hw00bk14mr5jk76k9m	1300.00	2026-08-13 11:04:11.64	2026-08-13 11:04:40.95
cmsreutnr00ld14mrn6v3vx67	cms9amf4v00028dv2ukwnqwnv	cmsrekmcw00bm14mr4rv7t04c	1400.00	2026-08-13 11:04:15.015	2026-08-13 11:04:45.615
\.


--
-- Data for Name: maquette_horaire; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.maquette_horaire (id, "schoolId", "academicYearId", "levelId", "uniteId", heures, "order", note, "createdAt", "updatedAt") FROM stdin;
cmsrlb76a00h3f5cw6lt54lql	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo5p00321flt3zrjfasf	6	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb76c00hhf5cwzmr5454a	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo7l003a1flt94lktm48	4	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb76e00hrf5cw1lbufr73	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo6n00361fltvj84yo1p	3	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb76g00hzf5cwhny7zoi8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo81003c1flt1tvosri0	3	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb76i00i7f5cwxerk9phr	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo6700341fltrezp3w77	3	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb76k00iff5cwdh3tj854	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo5a00301flt3vt4008x	2	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb76m00ilf5cw4tgl1267	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmskwlo6z00381flt759c1q81	1	0	\N	2026-08-13 14:04:56.721	2026-08-13 14:04:56.721
cmsrlb78h00ipf5cwmt9mkkiy	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo5p00321flt3zrjfasf	6	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb78i00j3f5cwu5jjva0e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo7l003a1flt94lktm48	4	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb78i00jdf5cwgz4n1m3x	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo6n00361fltvj84yo1p	3	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb78j00jlf5cw07atkjl5	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo81003c1flt1tvosri0	3	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb78k00jtf5cwgje875hz	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo6700341fltrezp3w77	3	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb78k00k1f5cw9yi4z543	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo5a00301flt3vt4008x	2	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb78l00k7f5cwjbaycgx0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmskwlo6z00381flt759c1q81	1	0	\N	2026-08-13 14:04:56.801	2026-08-13 14:04:56.801
cmsrlb7aa00kbf5cw0mgb16fp	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo5p00321flt3zrjfasf	6	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7ab00kpf5cwxxxj2ow3	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo7l003a1flt94lktm48	4	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7ac00kzf5cwdjwq15s0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo6n00361fltvj84yo1p	3	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7ad00l7f5cwh867zfsf	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo81003c1flt1tvosri0	3	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7ad00lff5cwvvaev9q7	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo6700341fltrezp3w77	3	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7ae00lnf5cwu0x95yr4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo5a00301flt3vt4008x	2	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7af00ltf5cwzj3jomch	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmskwlo6z00381flt759c1q81	1	0	\N	2026-08-13 14:04:56.866	2026-08-13 14:04:56.866
cmsrlb7bw00lxf5cwwch1smgp	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo5p00321flt3zrjfasf	8	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7bx00m7f5cwz8udhmie	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo6700341fltrezp3w77	8	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7by00mhf5cwds3ajs37	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo6n00361fltvj84yo1p	5	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7bz00mpf5cwoigsndnu	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo5a00301flt3vt4008x	3	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7c000mxf5cwn18zkkra	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo81003c1flt1tvosri0	2	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7c100n3f5cwgw2eoyxb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo6z00381flt759c1q81	1.5	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7c200n9f5cw3ao7rhb8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmskwlo7l003a1flt94lktm48	1.5	0	\N	2026-08-13 14:04:56.923	2026-08-13 14:04:56.923
cmsrlb7dx00nff5cw992jpomz	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo5p00321flt3zrjfasf	8	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7dz00npf5cw0c4exs7v	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo6700341fltrezp3w77	8	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7e000nzf5cwzqbz9geb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo6n00361fltvj84yo1p	5	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7e000o7f5cwirea5a0y	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo5a00301flt3vt4008x	3	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7e100off5cwrcswth8d	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo81003c1flt1tvosri0	2	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7e200olf5cw820un4gk	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo6z00381flt759c1q81	1.5	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7e200orf5cwio3cs2zu	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmskwlo7l003a1flt94lktm48	1.5	0	\N	2026-08-13 14:04:56.997	2026-08-13 14:04:56.997
cmsrlb7fw00oxf5cwkqiawjq2	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo5p00321flt3zrjfasf	8	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7fw00p7f5cw7dltkrel	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo6700341fltrezp3w77	8	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7fx00phf5cw69i50ayx	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo6n00361fltvj84yo1p	5	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7fy00ppf5cwgvsl6j1f	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo5a00301flt3vt4008x	3	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7fz00pxf5cwev7f09ik	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo81003c1flt1tvosri0	2	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7fz00q3f5cw6odt0e9e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo6z00381flt759c1q81	1.5	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7g000q9f5cw3tg118lc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugne00awf5cwk6hqwb86	cmskwlo7l003a1flt94lktm48	1.5	0	\N	2026-08-13 14:04:57.068	2026-08-13 14:04:57.068
cmsrlb7i000qff5cwm5duedw0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo5p00321flt3zrjfasf	8	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
cmsrlb7i200qpf5cwitg9jyzb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo6700341fltrezp3w77	8	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
cmsrlb7i300qzf5cwoonps01l	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo6n00361fltvj84yo1p	5	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
cmsrlb7i400r7f5cwv0p88oen	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo5a00301flt3vt4008x	3	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
cmsrlb7i600rff5cw9qlmakab	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo81003c1flt1tvosri0	2	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
cmsrlb7i700rlf5cw2klk3s34	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo6z00381flt759c1q81	1.5	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
cmsrlb7i800rrf5cwf56e6ppx	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrkugo000axf5cw4hrb81ok	cmskwlo7l003a1flt94lktm48	1.5	0	\N	2026-08-13 14:04:57.143	2026-08-13 14:04:57.143
\.


--
-- Data for Name: maquette_seances; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.maquette_seances (id, "maquetteHoraireId", "order", minutes, label) FROM stdin;
cmsrlb76a00h4f5cwxaojuysq	cmsrlb76a00h3f5cw6lt54lql	0	60	\N
cmsrlb76a00h5f5cw3nw758jo	cmsrlb76a00h3f5cw6lt54lql	1	60	\N
cmsrlb76a00h6f5cwwzuj7039	cmsrlb76a00h3f5cw6lt54lql	2	60	\N
cmsrlb76a00h7f5cw4es9onq4	cmsrlb76a00h3f5cw6lt54lql	3	60	\N
cmsrlb76a00h8f5cwxzzqwks3	cmsrlb76a00h3f5cw6lt54lql	4	60	\N
cmsrlb76a00h9f5cw2c81e74p	cmsrlb76a00h3f5cw6lt54lql	5	60	\N
cmsrlb76c00hif5cwjfllc9yw	cmsrlb76c00hhf5cwzmr5454a	0	60	\N
cmsrlb76c00hjf5cwvwsvtkpk	cmsrlb76c00hhf5cwzmr5454a	1	60	\N
cmsrlb76c00hkf5cw7pxt7mdd	cmsrlb76c00hhf5cwzmr5454a	2	60	\N
cmsrlb76c00hlf5cwhldxbcv0	cmsrlb76c00hhf5cwzmr5454a	3	60	\N
cmsrlb76e00hsf5cw0zywo0ut	cmsrlb76e00hrf5cw1lbufr73	0	60	\N
cmsrlb76e00htf5cw10v7hltc	cmsrlb76e00hrf5cw1lbufr73	1	60	\N
cmsrlb76e00huf5cw0snmseu0	cmsrlb76e00hrf5cw1lbufr73	2	60	\N
cmsrlb76g00i0f5cwx9jipkyc	cmsrlb76g00hzf5cwhny7zoi8	0	60	\N
cmsrlb76g00i1f5cw2i1litcv	cmsrlb76g00hzf5cwhny7zoi8	1	60	\N
cmsrlb76g00i2f5cw7nq260eh	cmsrlb76g00hzf5cwhny7zoi8	2	60	\N
cmsrlb76i00i8f5cwert5yf1v	cmsrlb76i00i7f5cwxerk9phr	0	60	\N
cmsrlb76i00i9f5cwoc7plbbl	cmsrlb76i00i7f5cwxerk9phr	1	60	\N
cmsrlb76i00iaf5cwgbscr1r6	cmsrlb76i00i7f5cwxerk9phr	2	60	\N
cmsrlb76k00igf5cwesekt2x6	cmsrlb76k00iff5cwdh3tj854	0	60	\N
cmsrlb76k00ihf5cw4o3njcnl	cmsrlb76k00iff5cwdh3tj854	1	60	\N
cmsrlb76m00imf5cwgdff9qmt	cmsrlb76m00ilf5cw4tgl1267	0	60	\N
cmsrlb78h00iqf5cwo7pindhf	cmsrlb78h00ipf5cwmt9mkkiy	0	60	\N
cmsrlb78h00irf5cwbjznqisc	cmsrlb78h00ipf5cwmt9mkkiy	1	60	\N
cmsrlb78h00isf5cwqshfro3q	cmsrlb78h00ipf5cwmt9mkkiy	2	60	\N
cmsrlb78h00itf5cw29c5q6wt	cmsrlb78h00ipf5cwmt9mkkiy	3	60	\N
cmsrlb78h00iuf5cwm7t9x4wd	cmsrlb78h00ipf5cwmt9mkkiy	4	60	\N
cmsrlb78h00ivf5cwz14ra00e	cmsrlb78h00ipf5cwmt9mkkiy	5	60	\N
cmsrlb78i00j4f5cwn7cb59po	cmsrlb78i00j3f5cwu5jjva0e	0	60	\N
cmsrlb78i00j5f5cw45cy3ccn	cmsrlb78i00j3f5cwu5jjva0e	1	60	\N
cmsrlb78i00j6f5cw8goptqi8	cmsrlb78i00j3f5cwu5jjva0e	2	60	\N
cmsrlb78i00j7f5cw2way6iad	cmsrlb78i00j3f5cwu5jjva0e	3	60	\N
cmsrlb78i00jef5cwhhih8cga	cmsrlb78i00jdf5cwgz4n1m3x	0	60	\N
cmsrlb78i00jff5cwainq8j3e	cmsrlb78i00jdf5cwgz4n1m3x	1	60	\N
cmsrlb78i00jgf5cw3l6gfeo8	cmsrlb78i00jdf5cwgz4n1m3x	2	60	\N
cmsrlb78j00jmf5cwg4kw36ek	cmsrlb78j00jlf5cw07atkjl5	0	60	\N
cmsrlb78j00jnf5cwlr4ghh84	cmsrlb78j00jlf5cw07atkjl5	1	60	\N
cmsrlb78j00jof5cwp1l4pkft	cmsrlb78j00jlf5cw07atkjl5	2	60	\N
cmsrlb78k00juf5cwjj5x0e5p	cmsrlb78k00jtf5cwgje875hz	0	60	\N
cmsrlb78k00jvf5cwluksf004	cmsrlb78k00jtf5cwgje875hz	1	60	\N
cmsrlb78k00jwf5cw334xcgys	cmsrlb78k00jtf5cwgje875hz	2	60	\N
cmsrlb78l00k2f5cwwad4f389	cmsrlb78k00k1f5cw9yi4z543	0	60	\N
cmsrlb78l00k3f5cwcftmzw18	cmsrlb78k00k1f5cw9yi4z543	1	60	\N
cmsrlb78l00k8f5cwcidn2luo	cmsrlb78l00k7f5cwjbaycgx0	0	60	\N
cmsrlb7aa00kcf5cwgbz7if5e	cmsrlb7aa00kbf5cw0mgb16fp	0	60	\N
cmsrlb7aa00kdf5cwy83nlm4p	cmsrlb7aa00kbf5cw0mgb16fp	1	60	\N
cmsrlb7aa00kef5cwudvfhaup	cmsrlb7aa00kbf5cw0mgb16fp	2	60	\N
cmsrlb7aa00kff5cwaydtfzhy	cmsrlb7aa00kbf5cw0mgb16fp	3	60	\N
cmsrlb7aa00kgf5cwnffgz41p	cmsrlb7aa00kbf5cw0mgb16fp	4	60	\N
cmsrlb7aa00khf5cwidr3fh80	cmsrlb7aa00kbf5cw0mgb16fp	5	60	\N
cmsrlb7ab00kqf5cwyg5g7bcu	cmsrlb7ab00kpf5cwxxxj2ow3	0	60	\N
cmsrlb7ab00krf5cw6cbzfajk	cmsrlb7ab00kpf5cwxxxj2ow3	1	60	\N
cmsrlb7ab00ksf5cw5bgz5um1	cmsrlb7ab00kpf5cwxxxj2ow3	2	60	\N
cmsrlb7ab00ktf5cw8ddraupk	cmsrlb7ab00kpf5cwxxxj2ow3	3	60	\N
cmsrlb7ac00l0f5cwktqgn17c	cmsrlb7ac00kzf5cwdjwq15s0	0	60	\N
cmsrlb7ac00l1f5cw64actpxw	cmsrlb7ac00kzf5cwdjwq15s0	1	60	\N
cmsrlb7ac00l2f5cw8wpcsc9z	cmsrlb7ac00kzf5cwdjwq15s0	2	60	\N
cmsrlb7ad00l8f5cwy1f5g4zw	cmsrlb7ad00l7f5cwh867zfsf	0	60	\N
cmsrlb7ad00l9f5cwwalze4t4	cmsrlb7ad00l7f5cwh867zfsf	1	60	\N
cmsrlb7ad00laf5cwekhp2msn	cmsrlb7ad00l7f5cwh867zfsf	2	60	\N
cmsrlb7ad00lgf5cwcve87bok	cmsrlb7ad00lff5cwvvaev9q7	0	60	\N
cmsrlb7ad00lhf5cw9m7fzwm7	cmsrlb7ad00lff5cwvvaev9q7	1	60	\N
cmsrlb7ad00lif5cw0oac5cfp	cmsrlb7ad00lff5cwvvaev9q7	2	60	\N
cmsrlb7ae00lof5cw4z25cxji	cmsrlb7ae00lnf5cwu0x95yr4	0	60	\N
cmsrlb7ae00lpf5cwypjv6m4b	cmsrlb7ae00lnf5cwu0x95yr4	1	60	\N
cmsrlb7af00luf5cwtkqxt4jj	cmsrlb7af00ltf5cwzj3jomch	0	60	\N
cmsrlb7bw00lyf5cwsz97ubuc	cmsrlb7bw00lxf5cwwch1smgp	0	120	\N
cmsrlb7bw00lzf5cwu17i9mti	cmsrlb7bw00lxf5cwwch1smgp	1	120	\N
cmsrlb7bw00m0f5cwlxbcj1ha	cmsrlb7bw00lxf5cwwch1smgp	2	120	\N
cmsrlb7bw00m1f5cweft1qcja	cmsrlb7bw00lxf5cwwch1smgp	3	120	\N
cmsrlb7bx00m8f5cwiri00ryb	cmsrlb7bx00m7f5cwz8udhmie	0	120	\N
cmsrlb7bx00m9f5cw9ddrt1r1	cmsrlb7bx00m7f5cwz8udhmie	1	120	\N
cmsrlb7bx00maf5cwx6tsd4vz	cmsrlb7bx00m7f5cwz8udhmie	2	120	\N
cmsrlb7bx00mbf5cwnpg6laet	cmsrlb7bx00m7f5cwz8udhmie	3	120	\N
cmsrlb7by00mif5cwty162qj2	cmsrlb7by00mhf5cwds3ajs37	0	120	\N
cmsrlb7by00mjf5cwx7smndne	cmsrlb7by00mhf5cwds3ajs37	1	120	\N
cmsrlb7by00mkf5cwi90wvzla	cmsrlb7by00mhf5cwds3ajs37	2	60	\N
cmsrlb7bz00mqf5cwn1x1fnhx	cmsrlb7bz00mpf5cwoigsndnu	0	60	\N
cmsrlb7bz00mrf5cwoz7zrp9z	cmsrlb7bz00mpf5cwoigsndnu	1	60	\N
cmsrlb7bz00msf5cwh6yxcrp2	cmsrlb7bz00mpf5cwoigsndnu	2	60	\N
cmsrlb7fw00oyf5cws48qmdt0	cmsrlb7fw00oxf5cwkqiawjq2	0	120	\N
cmsrlb7fw00ozf5cwyhretll6	cmsrlb7fw00oxf5cwkqiawjq2	1	120	\N
cmsrlb7fw00p0f5cwz4r7vbmz	cmsrlb7fw00oxf5cwkqiawjq2	2	120	\N
cmsrlb7fw00p1f5cwckw75z5u	cmsrlb7fw00oxf5cwkqiawjq2	3	120	\N
cmsrlb7fw00p8f5cwxc91fxan	cmsrlb7fw00p7f5cw7dltkrel	0	120	\N
cmsrlb7fw00p9f5cws2v0zpw5	cmsrlb7fw00p7f5cw7dltkrel	1	120	\N
cmsrlb7fx00paf5cwawzc8755	cmsrlb7fw00p7f5cw7dltkrel	2	120	\N
cmsrlb7fx00pbf5cwyq8g269r	cmsrlb7fw00p7f5cw7dltkrel	3	120	\N
cmsrlb7c000myf5cw6x40kaaf	cmsrlb7c000mxf5cwn18zkkra	0	60	\N
cmsrlb7c000mzf5cwwpc8d7dm	cmsrlb7c000mxf5cwn18zkkra	1	60	\N
cmsrlb7c100n4f5cw9ttg5bwo	cmsrlb7c100n3f5cwgw2eoyxb	0	60	\N
cmsrlb7c100n5f5cwdlh56l5l	cmsrlb7c100n3f5cwgw2eoyxb	1	30	\N
cmsrlb7c200naf5cwkes5orfj	cmsrlb7c200n9f5cw3ao7rhb8	0	60	\N
cmsrlb7c200nbf5cwc608xp9f	cmsrlb7c200n9f5cw3ao7rhb8	1	30	\N
cmsrlb7dy00ngf5cw478ddwq4	cmsrlb7dx00nff5cw992jpomz	0	120	\N
cmsrlb7dy00nhf5cw7tjugfl0	cmsrlb7dx00nff5cw992jpomz	1	120	\N
cmsrlb7dy00nif5cwv0dcj28e	cmsrlb7dx00nff5cw992jpomz	2	120	\N
cmsrlb7dy00njf5cw68yo3xms	cmsrlb7dx00nff5cw992jpomz	3	120	\N
cmsrlb7dz00nqf5cw64som9iu	cmsrlb7dz00npf5cw0c4exs7v	0	120	\N
cmsrlb7dz00nrf5cwiyicfncq	cmsrlb7dz00npf5cw0c4exs7v	1	120	\N
cmsrlb7dz00nsf5cwext8jxk6	cmsrlb7dz00npf5cw0c4exs7v	2	120	\N
cmsrlb7dz00ntf5cwikn6eiyl	cmsrlb7dz00npf5cw0c4exs7v	3	120	\N
cmsrlb7e000o0f5cwpjq4fhqm	cmsrlb7e000nzf5cwzqbz9geb	0	120	\N
cmsrlb7e000o1f5cwsk60nwru	cmsrlb7e000nzf5cwzqbz9geb	1	120	\N
cmsrlb7e000o2f5cwt46uxcsn	cmsrlb7e000nzf5cwzqbz9geb	2	60	\N
cmsrlb7e000o8f5cw4we7ytbk	cmsrlb7e000o7f5cwirea5a0y	0	60	\N
cmsrlb7e000o9f5cw7zvi46v9	cmsrlb7e000o7f5cwirea5a0y	1	60	\N
cmsrlb7e000oaf5cwu8ypiqh3	cmsrlb7e000o7f5cwirea5a0y	2	60	\N
cmsrlb7e100ogf5cwopclkeqg	cmsrlb7e100off5cwrcswth8d	0	60	\N
cmsrlb7e100ohf5cwhqgwcqya	cmsrlb7e100off5cwrcswth8d	1	60	\N
cmsrlb7e200omf5cwadbszley	cmsrlb7e200olf5cw820un4gk	0	60	\N
cmsrlb7e200onf5cwe8wwpxds	cmsrlb7e200olf5cw820un4gk	1	30	\N
cmsrlb7e200osf5cw96tpfkcu	cmsrlb7e200orf5cwio3cs2zu	0	60	\N
cmsrlb7e200otf5cwic76oyub	cmsrlb7e200orf5cwio3cs2zu	1	30	\N
cmsrlb7i000qgf5cwzfkav980	cmsrlb7i000qff5cwm5duedw0	0	120	\N
cmsrlb7i000qhf5cwd1hp7o1z	cmsrlb7i000qff5cwm5duedw0	1	120	\N
cmsrlb7i000qif5cwtt55fcxv	cmsrlb7i000qff5cwm5duedw0	2	120	\N
cmsrlb7i000qjf5cwokr4xij4	cmsrlb7i000qff5cwm5duedw0	3	120	\N
cmsrlb7i200qqf5cwh8p564dy	cmsrlb7i200qpf5cwitg9jyzb	0	120	\N
cmsrlb7i200qrf5cwymkp07ix	cmsrlb7i200qpf5cwitg9jyzb	1	120	\N
cmsrlb7i200qsf5cwq0vylal8	cmsrlb7i200qpf5cwitg9jyzb	2	120	\N
cmsrlb7i200qtf5cwga87fyym	cmsrlb7i200qpf5cwitg9jyzb	3	120	\N
cmsrlb7i300r0f5cwlgswgits	cmsrlb7i300qzf5cwoonps01l	0	120	\N
cmsrlb7i300r1f5cwzvdjhh4a	cmsrlb7i300qzf5cwoonps01l	1	120	\N
cmsrlb7i300r2f5cwg8etmwj3	cmsrlb7i300qzf5cwoonps01l	2	60	\N
cmsrlb7i400r8f5cw1j4t4u7x	cmsrlb7i400r7f5cwv0p88oen	0	60	\N
cmsrlb7i400r9f5cwh8y1i7dn	cmsrlb7i400r7f5cwv0p88oen	1	60	\N
cmsrlb7i400raf5cwm1t281wi	cmsrlb7i400r7f5cwv0p88oen	2	60	\N
cmsrlb7i600rgf5cw0r1apeq4	cmsrlb7i600rff5cw9qlmakab	0	60	\N
cmsrlb7i600rhf5cwec2obh8i	cmsrlb7i600rff5cw9qlmakab	1	60	\N
cmsrlb7i700rmf5cwgp49xm23	cmsrlb7i700rlf5cw2klk3s34	0	60	\N
cmsrlb7i700rnf5cwqqs6eyh3	cmsrlb7i700rlf5cw2klk3s34	1	30	\N
cmsrlb7i800rsf5cw52yi1zne	cmsrlb7i800rrf5cwf56e6ppx	0	60	\N
cmsrlb7i800rtf5cwxv4lhl9d	cmsrlb7i800rrf5cwf56e6ppx	1	30	\N
cmsrlb7fx00pif5cw4fztauh9	cmsrlb7fx00phf5cw69i50ayx	0	120	\N
cmsrlb7fx00pjf5cwqsltwrov	cmsrlb7fx00phf5cw69i50ayx	1	120	\N
cmsrlb7fx00pkf5cw5g283g4m	cmsrlb7fx00phf5cw69i50ayx	2	60	\N
cmsrlb7fy00pqf5cw3daxucgv	cmsrlb7fy00ppf5cwgvsl6j1f	0	60	\N
cmsrlb7fy00prf5cw2ofkmdp7	cmsrlb7fy00ppf5cwgvsl6j1f	1	60	\N
cmsrlb7fy00psf5cwaeo2fyhi	cmsrlb7fy00ppf5cwgvsl6j1f	2	60	\N
cmsrlb7fz00pyf5cw6dybuf4r	cmsrlb7fz00pxf5cwev7f09ik	0	60	\N
cmsrlb7fz00pzf5cw6rnpz6k2	cmsrlb7fz00pxf5cwev7f09ik	1	60	\N
cmsrlb7fz00q4f5cw1iqpioq1	cmsrlb7fz00q3f5cw6odt0e9e	0	60	\N
cmsrlb7fz00q5f5cws2f2c7xy	cmsrlb7fz00q3f5cw6odt0e9e	1	30	\N
cmsrlb7g000qaf5cwemm7a1wf	cmsrlb7g000q9f5cw3tg118lc	0	60	\N
cmsrlb7g000qbf5cwx1neu04j	cmsrlb7g000q9f5cw3tg118lc	1	30	\N
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.payments (id, "factureId", amount, method, reference, "paidAt", note, "createdAt", status, "validatedAt", "validatedById", "validatedByLabel", "cancelledAt", "cancelledById", "cancelledByLabel", "cancelReason", "recordedById", "recordedByLabel") FROM stdin;
cmsrjwyao00r1yke38dex5hdq	cmsrjvwl700o5yke3csuqf7ou	2000.00	cash	\N	2026-08-13 13:25:52.416	\N	2026-08-13 13:25:52.416	validated	2026-08-13 13:25:52.416	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
cmsrki7mv00znyke3mrjjxf9v	cmsrkfj5e00wwyke34wb3lmag	4500.00	cash	\N	2026-08-13 13:42:24.295	\N	2026-08-13 13:42:24.295	validated	2026-08-13 13:42:24.295	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
cmsrkk9vz012nyke3u8z7n1gu	cmsrkj3ic0101yke3vnxbf89o	4500.00	cash	\N	2026-08-13 13:44:00.526	\N	2026-08-13 13:44:00.527	validated	2026-08-13 13:44:00.526	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
cmsrkl4qd012zyke36q2ykwmn	cmsrjvwl700o5yke3csuqf7ou	900.00	cash	\N	2026-08-13 13:44:40.5	\N	2026-08-13 13:44:40.501	validated	2026-08-13 13:44:40.5	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
cmsrm5av201e6f5cw1fdkzmnh	cmsrkt3eg005ef5cws9iqz2i4	3800.00	cash	\N	2026-08-13 14:28:21.181	\N	2026-08-13 14:28:21.182	validated	2026-08-13 14:28:21.181	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
cmsrm6urd01fdf5cwdie8ii5k	cmsrkt2vx003uf5cwrcqy1py0	3000.00	cash	\N	2026-08-13 14:29:33.625	\N	2026-08-13 14:29:33.626	validated	2026-08-13 14:29:33.625	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
cmsrm73pk01gkf5cwfgffnglg	cmsrkt2zg0041f5cw1c8mzg49	3000.00	cash	\N	2026-08-13 14:29:45.224	\N	2026-08-13 14:29:45.225	validated	2026-08-13 14:29:45.224	\N	\N	\N	\N	\N	\N	cmshi6r190004kwhymjfpie0w	\N
\.


--
-- Data for Name: period_templates; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.period_templates (id, "schoolId", cycle, type, "createdAt", "updatedAt") FROM stdin;
cmsrem2ek00bo14mr0eg0mt4m	cms9amf4v00028dv2ukwnqwnv	Primaire	Semestre	2026-08-13 10:57:26.445	2026-08-13 10:57:26.445
cmsrem2f400bw14mrfax860ac	cms9amf4v00028dv2ukwnqwnv	Préscolaire	Trimestre	2026-08-13 10:57:26.463	2026-08-13 10:58:07.359
\.


--
-- Data for Name: period_template_slots; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.period_template_slots (id, "templateId", "order", "startDay", "startMonth", "endDay", "endMonth") FROM stdin;
cmsrem2ek00bp14mr8a7yvvwf	cmsrem2ek00bo14mr0eg0mt4m	1	1	9	31	1
cmsrem2ek00bq14mriz88ru0q	cmsrem2ek00bo14mr0eg0mt4m	2	1	2	30	6
cmsremxzi00cq14mr8vs9ycwp	cmsrem2f400bw14mrfax860ac	1	1	9	31	1
cmsremxzi00cr14mrpm59wz39	cmsrem2f400bw14mrfax860ac	2	1	2	30	4
cmsremxzi00cs14mra38w4zvf	cmsrem2f400bw14mrfax860ac	3	1	5	30	6
\.


--
-- Data for Name: programmation_unites; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.programmation_unites (id, "schoolId", "academicYearId", "levelId", "periodId", "uniteId", base, "coefInterne", "coefMassar", "order", "createdAt", "updatedAt") FROM stdin;
cmskwlopf005b1fltp48r31ob	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlorr005p1fltul5udt1e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlotv00641fltllhn6to4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlow7006j1fltefqbeec2	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwloyn006x1fltpvsmt4ak	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp0s00781flt7086drm0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp37007k1fltpyzsmw6y	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bf00c814mrq81kkffu	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp64007u1fltkj49wuct	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6500831flt16nb7cnd	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp65008d1flttn4vhxlt	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp66008n1flt7zjxhg3l	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp67008w1fltaqxtlhab	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6800921fltrce40qc5	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6800991fltg5yb3vcr	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	cmsrem3bp00ca14mr8unkaher	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncjy00dx1flt1xp1ly5e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncma00eb1fltiqgzcvoi	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwnco400eq1flt9bdu1e8r	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncpw00f51flts13wrhbl	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncsb00fj1flttqibg1r8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncu300fu1flt4jrxdvrg	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncwf00g61fltho1ysxzo	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bf00c814mrq81kkffu	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gg1fltt7ghcc8e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gp1fltmte9xndf	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00gz1fltqdnp6fyc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00h91flt3pqtvei4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyu00hi1fltxqovuhb8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyv00ho1fltznf7c2wr	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyw00hv1fltaogyeq8p	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	cmsrem3bp00ca14mr8unkaher	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
psc_ac49ceaa0fbd7620c25a	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fc50978b8f07f50e213c	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6d382a7f61d12a8864ed	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_200c88ffcf3993580f96	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8fd86923dff29617adec	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_73f37e082c0a6a9a1e5a	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_715602d0ae556e36ebf8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3c500cc14mrjyr2x9qo	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ce523e4a354355aaa68a	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f8d7348fc3dd53c0a394	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fe2ad5c3c0ca3019d65f	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5a0963e20cf962941316	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e0e968e841172426db18	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e80c6f4a5acbb6d2d563	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b2426e1aa6e1c95fe0a4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_11ae97c4bd6d08a95209	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_83215886090af95ad70e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0a75ae95db01de279351	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_57091f1d82b17b94d10e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_65211cc031af15df0334	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0fb4595ad0e5d3089063	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ba3d79d0984ebd9ebd58	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3c500cc14mrjyr2x9qo	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ee46474d8f63229797cb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1ee6d894737fc13340af	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_42527e91c178d5591912	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5a23e1e3eb5d55b0b980	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a2a74c07939ba83da280	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_823d857f30be0fe92030	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_67d1bd3b738021bb56c2	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7cb6a57740cb3d6e1c8f	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_c3606c4ad47557d9f386	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b9824b1abf3b30717056	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_4a07885cafe2363a3b26	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fbee75611c04246de128	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7b423a3e92b3f24e0087	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3d4192af52813951d109	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3e4a97143924b6eec6d1	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_aaba9c8818054822d787	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_bdac536084e55e52d7ea	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_26e1b4db7c69d7ae0b07	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1c2cd7d28d9c3c285410	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_891707128ae50bc32f2e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_100bb692416a02183d68	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsrem3cf00ce14mrqfvrwoy0	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_41330869051f447f710d	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9b21f3ec3645d5fba4a3	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_50c373aa3b22dc259a11	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5175ae98f535084e5aec	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d61cde5a5253f07d07df	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9f016bee47fbff4487d6	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1744b69c38a7fc1e34d2	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	cmsremy0i00d414mr39rmam7u	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9d670bca5356047ee2fb	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_608fdcb7c5fc1c798e43	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_581df21107826221a063	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fa4adfb38cedc4d9085e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_82b8e0543303316b22df	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_4b1c940d243e5244871e	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_39c690cfedff3c217c71	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	cmsremy0i00d414mr39rmam7u	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_cdf58c0828b80de30744	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo5a00301flt3vt4008x	10	2	2	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_c76109244ec9026224dc	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo5p00321flt3zrjfasf	10	4	4	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5473a208a40c985edbd0	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo6700341fltrezp3w77	10	3	3	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8ad8ba66c1c1df97c28a	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo6n00361fltvj84yo1p	10	3	3	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a79dd734c43906b74687	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo6z00381flt759c1q81	10	2	2	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_06a2a7217874242e207b	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo7l003a1flt94lktm48	10	1	1	5	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_147058a36c2b7fce07d4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	cmsremy0i00d414mr39rmam7u	cmskwlo81003c1flt1tvosri0	10	1	1	6	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
\.


--
-- Data for Name: programmation_evaluations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.programmation_evaluations (id, "programmationUniteId", kind, nombre, coef) FROM stdin;
cmskwlopf005c1flt5hwbgcpl	cmskwlopf005b1fltp48r31ob	controle_continu	3	1
cmskwlopf005d1fltynkhmxme	cmskwlopf005b1fltp48r31ob	activite_integree	1	1
cmskwlorr005q1fltiok39jg0	cmskwlorr005p1fltul5udt1e	controle_continu	4	1
cmskwlorr005r1fltwqx1zwar	cmskwlorr005p1fltul5udt1e	activite_integree	1	1
cmskwlotv00651flt5yxuohvb	cmskwlotv00641fltllhn6to4	controle_continu	4	1
cmskwlotv00661flt3aumtv6l	cmskwlotv00641fltllhn6to4	activite_integree	1	1
cmskwlow7006k1fltkcqjvvup	cmskwlow7006j1fltefqbeec2	controle_continu	4	1
cmskwlow7006l1flty5u25v0z	cmskwlow7006j1fltefqbeec2	activite_integree	1	1
cmskwloyn006y1flthncxh242	cmskwloyn006x1fltpvsmt4ak	controle_continu	2	1
cmskwloyn006z1flt042biyyk	cmskwloyn006x1fltpvsmt4ak	activite_integree	1	1
cmskwlp0t00791fltsuze7rdw	cmskwlp0s00781flt7086drm0	controle_continu	1	1
cmskwlp0t007a1fltcsdgwuqh	cmskwlp0s00781flt7086drm0	activite_integree	0	1
cmskwlp37007l1flt6pnfyhr7	cmskwlp37007k1fltpyzsmw6y	controle_continu	1	1
cmskwlp37007m1fltubcg6yht	cmskwlp37007k1fltpyzsmw6y	activite_integree	0	1
cmskwlp64007v1fltiqmutfu0	cmskwlp64007u1fltkj49wuct	controle_continu	3	1
cmskwlp64007w1fltw7litwky	cmskwlp64007u1fltkj49wuct	activite_integree	1	1
cmskwlp6500841fltbzr2ssf7	cmskwlp6500831flt16nb7cnd	controle_continu	4	1
cmskwlp6500851fltb8n2vvsa	cmskwlp6500831flt16nb7cnd	activite_integree	1	1
cmskwlp66008e1flt68s2malz	cmskwlp65008d1flttn4vhxlt	controle_continu	4	1
cmskwlp66008f1flt3jevjg8y	cmskwlp65008d1flttn4vhxlt	activite_integree	1	1
cmskwlp66008o1fltpqyu8fgh	cmskwlp66008n1flt7zjxhg3l	controle_continu	4	1
cmskwlp66008p1flt1p2ady8u	cmskwlp66008n1flt7zjxhg3l	activite_integree	1	1
cmskwlp67008x1fltg7ee2ypo	cmskwlp67008w1fltaqxtlhab	controle_continu	2	1
cmskwlp67008y1flth0nh8wz8	cmskwlp67008w1fltaqxtlhab	activite_integree	1	1
cmskwlp6800931flttks4suyh	cmskwlp6800921fltrce40qc5	controle_continu	1	1
cmskwlp6800941fltnhw6tayj	cmskwlp6800921fltrce40qc5	activite_integree	0	1
cmskwlp68009a1fltk07rfqnh	cmskwlp6800991fltg5yb3vcr	controle_continu	1	1
cmskwlp68009b1fltxkx6ajxd	cmskwlp6800991fltg5yb3vcr	activite_integree	0	1
cmskwncjy00dy1flt6168yosq	cmskwncjy00dx1flt1xp1ly5e	controle_continu	3	1
cmskwncjy00dz1flt5q1sxfnx	cmskwncjy00dx1flt1xp1ly5e	activite_integree	1	1
cmskwncma00ec1fltfapua19v	cmskwncma00eb1fltiqgzcvoi	controle_continu	4	1
cmskwncmb00ed1flt5jj7pxhb	cmskwncma00eb1fltiqgzcvoi	activite_integree	1	1
cmskwnco400er1fltdj5hac9r	cmskwnco400eq1flt9bdu1e8r	controle_continu	4	1
cmskwnco400es1flt58awjh2t	cmskwnco400eq1flt9bdu1e8r	activite_integree	1	1
cmskwncpw00f61fltwwvt7k6r	cmskwncpw00f51flts13wrhbl	controle_continu	4	1
cmskwncpw00f71fltyqdbw7in	cmskwncpw00f51flts13wrhbl	activite_integree	1	1
cmskwncsb00fk1fltbloz06ox	cmskwncsb00fj1flttqibg1r8	controle_continu	2	1
cmskwncsb00fl1flt1pmxtia4	cmskwncsb00fj1flttqibg1r8	activite_integree	1	1
cmskwncu300fv1flt68dbcp78	cmskwncu300fu1flt4jrxdvrg	controle_continu	1	1
cmskwncu300fw1fltclixdh3u	cmskwncu300fu1flt4jrxdvrg	activite_integree	0	1
cmskwncwf00g71flt8o50rxh9	cmskwncwf00g61fltho1ysxzo	controle_continu	1	1
cmskwncwf00g81flt9btkjuwm	cmskwncwf00g61fltho1ysxzo	activite_integree	0	1
cmskwncys00gh1fltx2nnc3mz	cmskwncys00gg1fltt7ghcc8e	controle_continu	3	1
cmskwncys00gi1fltfb4eejxd	cmskwncys00gg1fltt7ghcc8e	activite_integree	1	1
cmskwncys00gq1flt38ogoykx	cmskwncys00gp1fltmte9xndf	controle_continu	4	1
cmskwncys00gr1fltm1ww4ss7	cmskwncys00gp1fltmte9xndf	activite_integree	1	1
cmskwncyt00h01fltgoidy0hq	cmskwncyt00gz1fltqdnp6fyc	controle_continu	4	1
cmskwncyt00h11fltvksek04v	cmskwncyt00gz1fltqdnp6fyc	activite_integree	1	1
cmskwncyu00ha1fltpqsqy2jb	cmskwncyt00h91flt3pqtvei4	controle_continu	4	1
cmskwncyu00hb1flt18i0trw1	cmskwncyt00h91flt3pqtvei4	activite_integree	1	1
cmskwncyu00hj1flt9hu6vt1x	cmskwncyu00hi1fltxqovuhb8	controle_continu	2	1
cmskwncyu00hk1fltq7a42in0	cmskwncyu00hi1fltxqovuhb8	activite_integree	1	1
cmskwncyv00hp1flt4ze8drml	cmskwncyv00ho1fltznf7c2wr	controle_continu	1	1
cmskwncyv00hq1fltaf2hc4yf	cmskwncyv00ho1fltznf7c2wr	activite_integree	0	1
cmskwncyw00hw1fltilly0jpb	cmskwncyw00hv1fltaogyeq8p	controle_continu	1	1
cmskwncyw00hx1fltj6vyltjs	cmskwncyw00hv1fltaogyeq8p	activite_integree	0	1
psc_fdc12ec20e1e62128320	psc_ac49ceaa0fbd7620c25a	activite_integree	1	1
psc_2c3a523c37a6d56010db	psc_ac49ceaa0fbd7620c25a	controle_continu	3	1
psc_abeb8cc6f379498adb3c	psc_fc50978b8f07f50e213c	activite_integree	1	1
psc_e2621fa47b0b6b05f11f	psc_fc50978b8f07f50e213c	controle_continu	4	1
psc_2b06b9ceb163cf205631	psc_6d382a7f61d12a8864ed	activite_integree	1	1
psc_0bdd900983bddfd8a367	psc_6d382a7f61d12a8864ed	controle_continu	4	1
psc_3809ceac055d23d336a6	psc_200c88ffcf3993580f96	activite_integree	1	1
psc_2edb5262ab017b35439c	psc_200c88ffcf3993580f96	controle_continu	4	1
psc_2c4917cddd9875074107	psc_8fd86923dff29617adec	activite_integree	1	1
psc_609dbf6053d65f412710	psc_8fd86923dff29617adec	controle_continu	2	1
psc_6729dfae1873f839c7a6	psc_73f37e082c0a6a9a1e5a	activite_integree	0	1
psc_586245e6c5659697d2c1	psc_73f37e082c0a6a9a1e5a	controle_continu	1	1
psc_6397f1a45760bc7ffa6a	psc_715602d0ae556e36ebf8	activite_integree	0	1
psc_749449b322a2691bf786	psc_715602d0ae556e36ebf8	controle_continu	1	1
psc_a1db693d416b07e6c719	psc_ce523e4a354355aaa68a	activite_integree	1	1
psc_604b92efd6fe607eadc9	psc_ce523e4a354355aaa68a	controle_continu	3	1
psc_b5b052d0eb634d907fe4	psc_f8d7348fc3dd53c0a394	activite_integree	1	1
psc_06c481d9cc8c8eb3b527	psc_f8d7348fc3dd53c0a394	controle_continu	4	1
psc_edc9fd7027be0285c981	psc_fe2ad5c3c0ca3019d65f	activite_integree	1	1
psc_a4971dfff4bc24116110	psc_fe2ad5c3c0ca3019d65f	controle_continu	4	1
psc_70b57c66e32f73bd17a3	psc_5a0963e20cf962941316	activite_integree	1	1
psc_ec707447bf83131b2efc	psc_5a0963e20cf962941316	controle_continu	4	1
psc_dd5393fe5efd1f56fd20	psc_e0e968e841172426db18	activite_integree	1	1
psc_54bce71a5d8b8fa84a1a	psc_e0e968e841172426db18	controle_continu	2	1
psc_46c163baa6d4e7421d1b	psc_e80c6f4a5acbb6d2d563	activite_integree	0	1
psc_fb327062daed8c7d95e1	psc_e80c6f4a5acbb6d2d563	controle_continu	1	1
psc_208c36ff7b560005908e	psc_b2426e1aa6e1c95fe0a4	activite_integree	0	1
psc_daac8109b104e361041e	psc_b2426e1aa6e1c95fe0a4	controle_continu	1	1
psc_ba1cd066ee19af3c70be	psc_11ae97c4bd6d08a95209	activite_integree	1	1
psc_fe85755731da7986475f	psc_11ae97c4bd6d08a95209	controle_continu	3	1
psc_6277a2316b998e9aad31	psc_83215886090af95ad70e	activite_integree	1	1
psc_37eff378abd16628a5cb	psc_83215886090af95ad70e	controle_continu	4	1
psc_c8c0dd9e5c487cc00580	psc_0a75ae95db01de279351	activite_integree	1	1
psc_e98ad95c132d1076ce47	psc_0a75ae95db01de279351	controle_continu	4	1
psc_c1fa6b2e9062d0d9df00	psc_57091f1d82b17b94d10e	activite_integree	1	1
psc_1e499d5c01ae7db3454d	psc_57091f1d82b17b94d10e	controle_continu	4	1
psc_9350266a17bc206e70c1	psc_65211cc031af15df0334	activite_integree	1	1
psc_701c384c969189e72dce	psc_65211cc031af15df0334	controle_continu	2	1
psc_39ea885b55f6bf665c50	psc_0fb4595ad0e5d3089063	activite_integree	0	1
psc_d026066b40aa87b97f2b	psc_0fb4595ad0e5d3089063	controle_continu	1	1
psc_ea4aece7531897d5217f	psc_ba3d79d0984ebd9ebd58	activite_integree	0	1
psc_09c276b375627cee01b3	psc_ba3d79d0984ebd9ebd58	controle_continu	1	1
psc_d0ec97c38abe7e8edaeb	psc_ee46474d8f63229797cb	activite_integree	1	1
psc_9c097a0ee20fc02fe6a0	psc_ee46474d8f63229797cb	controle_continu	3	1
psc_1444fa164ba9376e81b3	psc_1ee6d894737fc13340af	activite_integree	1	1
psc_33a796463bf922a3f33d	psc_1ee6d894737fc13340af	controle_continu	4	1
psc_5f5d1e2c4908a53afacd	psc_42527e91c178d5591912	activite_integree	1	1
psc_beeae56033d7839573fc	psc_42527e91c178d5591912	controle_continu	4	1
psc_0d2b196df93fcb223e06	psc_5a23e1e3eb5d55b0b980	activite_integree	1	1
psc_3babc1d0395b5ce8271e	psc_5a23e1e3eb5d55b0b980	controle_continu	4	1
psc_3a0b10d06c3c55d8701b	psc_a2a74c07939ba83da280	activite_integree	1	1
psc_b79119b95126c55aa391	psc_a2a74c07939ba83da280	controle_continu	2	1
psc_487ac18e2bf828aeeab6	psc_823d857f30be0fe92030	activite_integree	0	1
psc_37e47c8d77561682a6cd	psc_823d857f30be0fe92030	controle_continu	1	1
psc_9f722f2dd8a0fe5fc5c6	psc_67d1bd3b738021bb56c2	activite_integree	0	1
psc_b4cf0c8c99f346818866	psc_67d1bd3b738021bb56c2	controle_continu	1	1
psc_61a75b085f6495fcd6be	psc_7cb6a57740cb3d6e1c8f	activite_integree	1	1
psc_43371df078040586c30b	psc_7cb6a57740cb3d6e1c8f	controle_continu	3	1
psc_54eb3eb4d065b81915c8	psc_c3606c4ad47557d9f386	activite_integree	1	1
psc_efbd4e6a50a87e5c4335	psc_c3606c4ad47557d9f386	controle_continu	4	1
psc_767c4c7387bfe472922b	psc_b9824b1abf3b30717056	activite_integree	1	1
psc_33acdbb583de22ea34b2	psc_b9824b1abf3b30717056	controle_continu	4	1
psc_c9054ba036d85fac66fc	psc_4a07885cafe2363a3b26	activite_integree	1	1
psc_e1b6e176dbaa4eb90efa	psc_4a07885cafe2363a3b26	controle_continu	4	1
psc_e4741f3bc03616899284	psc_fbee75611c04246de128	activite_integree	1	1
psc_eeb3f2c4f3ce4905ca33	psc_fbee75611c04246de128	controle_continu	2	1
psc_c48e9ba4b0ac618321c9	psc_7b423a3e92b3f24e0087	activite_integree	0	1
psc_ca16bd993d39af82b476	psc_7b423a3e92b3f24e0087	controle_continu	1	1
psc_912a87bc0576569e4654	psc_3d4192af52813951d109	activite_integree	0	1
psc_b44ef006c45e987c18eb	psc_3d4192af52813951d109	controle_continu	1	1
psc_0c53612038e5cdc25fb5	psc_3e4a97143924b6eec6d1	activite_integree	1	1
psc_bad452e32b875f582e8f	psc_3e4a97143924b6eec6d1	controle_continu	3	1
psc_3db4cb59641a48631d9f	psc_aaba9c8818054822d787	activite_integree	1	1
psc_bc55bb8f8602cf0ef1e3	psc_aaba9c8818054822d787	controle_continu	4	1
psc_7838bfb4af57fafa6e34	psc_bdac536084e55e52d7ea	activite_integree	1	1
psc_7a834ea8773eb36f22e8	psc_bdac536084e55e52d7ea	controle_continu	4	1
psc_98c3f56f22ede3536bf7	psc_26e1b4db7c69d7ae0b07	activite_integree	1	1
psc_aae3a7e7969f4c877ad3	psc_26e1b4db7c69d7ae0b07	controle_continu	4	1
psc_ac15c8be524e194cac54	psc_1c2cd7d28d9c3c285410	activite_integree	1	1
psc_800d7308fb97ec7806d1	psc_1c2cd7d28d9c3c285410	controle_continu	2	1
psc_6d186d0f948f0e952fdd	psc_891707128ae50bc32f2e	activite_integree	0	1
psc_0101efdb90f7908a2fa2	psc_891707128ae50bc32f2e	controle_continu	1	1
psc_50bd31dd9f196e6b85c5	psc_100bb692416a02183d68	activite_integree	0	1
psc_1fa5ed6e78ac1b75a086	psc_100bb692416a02183d68	controle_continu	1	1
psc_9608402601678d0d6eaf	psc_41330869051f447f710d	activite_integree	1	1
psc_15896a75767424701c53	psc_41330869051f447f710d	controle_continu	3	1
psc_d451dc06547b7e372bc8	psc_9b21f3ec3645d5fba4a3	activite_integree	1	1
psc_c85ebda94383194d7111	psc_9b21f3ec3645d5fba4a3	controle_continu	4	1
psc_a10de779865cb3fd898a	psc_50c373aa3b22dc259a11	activite_integree	1	1
psc_259c00a8e05c5a0a6451	psc_50c373aa3b22dc259a11	controle_continu	4	1
psc_21d2d8496337570afa94	psc_5175ae98f535084e5aec	activite_integree	1	1
psc_facf3087a37489670f29	psc_5175ae98f535084e5aec	controle_continu	4	1
psc_f253bc35ce5c03c433e8	psc_d61cde5a5253f07d07df	activite_integree	1	1
psc_2f3f1ef5cf5f365c8d3a	psc_d61cde5a5253f07d07df	controle_continu	2	1
psc_86de2aa7ccf69a421165	psc_9f016bee47fbff4487d6	activite_integree	0	1
psc_d8b5a3562d44895eb79c	psc_9f016bee47fbff4487d6	controle_continu	1	1
psc_61404afb0f169b6e9a20	psc_1744b69c38a7fc1e34d2	activite_integree	0	1
psc_12822c041852ba784026	psc_1744b69c38a7fc1e34d2	controle_continu	1	1
psc_ae4e476f7522069291b2	psc_9d670bca5356047ee2fb	activite_integree	1	1
psc_b1505ca46cea662cac70	psc_9d670bca5356047ee2fb	controle_continu	3	1
psc_f381162141c2201d6b58	psc_608fdcb7c5fc1c798e43	activite_integree	1	1
psc_9b015e29f22bc00286f0	psc_608fdcb7c5fc1c798e43	controle_continu	4	1
psc_f54c1b7a18b0bfd6e30a	psc_581df21107826221a063	activite_integree	1	1
psc_780a9e6f2761ebfbec04	psc_581df21107826221a063	controle_continu	4	1
psc_c7fb8f0375ab86b7f2b0	psc_fa4adfb38cedc4d9085e	activite_integree	1	1
psc_abb890f7b56874b5471e	psc_fa4adfb38cedc4d9085e	controle_continu	4	1
psc_38dfe61d468a22b8165c	psc_82b8e0543303316b22df	activite_integree	1	1
psc_857de78860256c0eccb1	psc_82b8e0543303316b22df	controle_continu	2	1
psc_b929091ca54c0a4f6ad6	psc_4b1c940d243e5244871e	activite_integree	0	1
psc_0d8c6bbfe867a087b868	psc_4b1c940d243e5244871e	controle_continu	1	1
psc_a59534e4b89c9df15ece	psc_39c690cfedff3c217c71	activite_integree	0	1
psc_008fa10d1815fb91eddb	psc_39c690cfedff3c217c71	controle_continu	1	1
psc_ca2539a2932e752c7a52	psc_cdf58c0828b80de30744	activite_integree	1	1
psc_722f608d1dfc372e913c	psc_cdf58c0828b80de30744	controle_continu	3	1
psc_a22db6a757d5e00e3a3a	psc_c76109244ec9026224dc	activite_integree	1	1
psc_1c2a534f83cfeb65667e	psc_c76109244ec9026224dc	controle_continu	4	1
psc_b2e5de83c0309e0a10eb	psc_5473a208a40c985edbd0	activite_integree	1	1
psc_ca8ce2ee013494c98231	psc_5473a208a40c985edbd0	controle_continu	4	1
psc_1bc1ef3d9483d88e134d	psc_8ad8ba66c1c1df97c28a	activite_integree	1	1
psc_fdc0daf50ead1f2eefb8	psc_8ad8ba66c1c1df97c28a	controle_continu	4	1
psc_c1480ccbb496fab85b45	psc_a79dd734c43906b74687	activite_integree	1	1
psc_2f3d2e0158efc0e7ec8b	psc_a79dd734c43906b74687	controle_continu	2	1
psc_8f39817aea825280072c	psc_06a2a7217874242e207b	activite_integree	0	1
psc_1bc430e8d485d90bd01f	psc_06a2a7217874242e207b	controle_continu	1	1
psc_8b445f190d89da1dd043	psc_147058a36c2b7fce07d4	activite_integree	0	1
psc_0aee47fd54ebfba27db9	psc_147058a36c2b7fce07d4	controle_continu	1	1
\.


--
-- Data for Name: programmation_matieres; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.programmation_matieres (id, "schoolId", "programmationUniteId", "subjectId", "coefInterneActive", "coefInterne", "coefMassarActive", "coefMassar", "order", "createdAt", "updatedAt") FROM stdin;
cmskwlopf005g1fltwn3vxs6g	cms9amf4v00028dv2ukwnqwnv	cmskwlopf005b1fltp48r31ob	cmskwlo9h003i1flthyu7f7qk	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlopf005h1fltqjcqxb5p	cms9amf4v00028dv2ukwnqwnv	cmskwlopf005b1fltp48r31ob	cmskwlo9u003l1fltzx1wvzun	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlopf005i1flttbuzvx5t	cms9amf4v00028dv2ukwnqwnv	cmskwlopf005b1fltp48r31ob	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlopf005f1flt87f1qwio	cms9amf4v00028dv2ukwnqwnv	cmskwlopf005b1fltp48r31ob	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlorr005u1fltbh10fich	cms9amf4v00028dv2ukwnqwnv	cmskwlorr005p1fltul5udt1e	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlorr005v1fltc09zg897	cms9amf4v00028dv2ukwnqwnv	cmskwlorr005p1fltul5udt1e	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlorr005w1flt7wshvah3	cms9amf4v00028dv2ukwnqwnv	cmskwlorr005p1fltul5udt1e	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlorr005x1fltgfyy8ae7	cms9amf4v00028dv2ukwnqwnv	cmskwlorr005p1fltul5udt1e	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlorr005t1fltba5day0g	cms9amf4v00028dv2ukwnqwnv	cmskwlorr005p1fltul5udt1e	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlotv00691fltbinai8i1	cms9amf4v00028dv2ukwnqwnv	cmskwlotv00641fltllhn6to4	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlotv006a1fltx4b51ubq	cms9amf4v00028dv2ukwnqwnv	cmskwlotv00641fltllhn6to4	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlotv006b1fltaaq3etj7	cms9amf4v00028dv2ukwnqwnv	cmskwlotv00641fltllhn6to4	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlotv006c1fltv50kgfh0	cms9amf4v00028dv2ukwnqwnv	cmskwlotv00641fltllhn6to4	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlotv00681flt5u9qopmh	cms9amf4v00028dv2ukwnqwnv	cmskwlotv00641fltllhn6to4	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlow7006o1fltcu605ble	cms9amf4v00028dv2ukwnqwnv	cmskwlow7006j1fltefqbeec2	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlow7006p1fltqbwy5eec	cms9amf4v00028dv2ukwnqwnv	cmskwlow7006j1fltefqbeec2	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlow7006q1fltf4sq2xeh	cms9amf4v00028dv2ukwnqwnv	cmskwlow7006j1fltefqbeec2	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlow7006n1fltf3h5is5t	cms9amf4v00028dv2ukwnqwnv	cmskwlow7006j1fltefqbeec2	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwloyn00711fltsaupowpi	cms9amf4v00028dv2ukwnqwnv	cmskwloyn006x1fltpvsmt4ak	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp0t007d1fltj51h3nq5	cms9amf4v00028dv2ukwnqwnv	cmskwlp0s00781flt7086drm0	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp0t007c1fltubog78f5	cms9amf4v00028dv2ukwnqwnv	cmskwlp0s00781flt7086drm0	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp37007o1fltyto1rzmg	cms9amf4v00028dv2ukwnqwnv	cmskwlp37007k1fltpyzsmw6y	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp64007y1flts2pplofb	cms9amf4v00028dv2ukwnqwnv	cmskwlp64007u1fltkj49wuct	cmskwlo9h003i1flthyu7f7qk	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp64007z1fltbjjfi29b	cms9amf4v00028dv2ukwnqwnv	cmskwlp64007u1fltkj49wuct	cmskwlo9u003l1fltzx1wvzun	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6400801flt1iul1r16	cms9amf4v00028dv2ukwnqwnv	cmskwlp64007u1fltkj49wuct	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6400811flt96ibbmqa	cms9amf4v00028dv2ukwnqwnv	cmskwlp64007u1fltkj49wuct	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6500871fltj51ovazf	cms9amf4v00028dv2ukwnqwnv	cmskwlp6500831flt16nb7cnd	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6500881fltg041g5oh	cms9amf4v00028dv2ukwnqwnv	cmskwlp6500831flt16nb7cnd	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6500891flt9ij3adpz	cms9amf4v00028dv2ukwnqwnv	cmskwlp6500831flt16nb7cnd	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp65008a1fltin1zgovu	cms9amf4v00028dv2ukwnqwnv	cmskwlp6500831flt16nb7cnd	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp65008b1fltdcmph3m0	cms9amf4v00028dv2ukwnqwnv	cmskwlp6500831flt16nb7cnd	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp66008h1flthh6tyn6f	cms9amf4v00028dv2ukwnqwnv	cmskwlp65008d1flttn4vhxlt	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp66008i1fltdd9ort9s	cms9amf4v00028dv2ukwnqwnv	cmskwlp65008d1flttn4vhxlt	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp66008j1flthr43qtj6	cms9amf4v00028dv2ukwnqwnv	cmskwlp65008d1flttn4vhxlt	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp66008k1flt9957fntm	cms9amf4v00028dv2ukwnqwnv	cmskwlp65008d1flttn4vhxlt	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp66008l1flttfan3deg	cms9amf4v00028dv2ukwnqwnv	cmskwlp65008d1flttn4vhxlt	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp67008r1flt2fi4rc1p	cms9amf4v00028dv2ukwnqwnv	cmskwlp66008n1flt7zjxhg3l	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp67008s1fltsm8ksiip	cms9amf4v00028dv2ukwnqwnv	cmskwlp66008n1flt7zjxhg3l	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp67008t1fltg5n17u6p	cms9amf4v00028dv2ukwnqwnv	cmskwlp66008n1flt7zjxhg3l	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp67008u1fltssy8kgre	cms9amf4v00028dv2ukwnqwnv	cmskwlp66008n1flt7zjxhg3l	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6700901fltq8dc717s	cms9amf4v00028dv2ukwnqwnv	cmskwlp67008w1fltaqxtlhab	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6800961flty20o3c9s	cms9amf4v00028dv2ukwnqwnv	cmskwlp6800921fltrce40qc5	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp6800971flt7pghggd2	cms9amf4v00028dv2ukwnqwnv	cmskwlp6800921fltrce40qc5	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwlp68009d1fltpcvyodyo	cms9amf4v00028dv2ukwnqwnv	cmskwlp6800991fltg5yb3vcr	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncjy00e41fltk6s3oltg	cms9amf4v00028dv2ukwnqwnv	cmskwncjy00dx1flt1xp1ly5e	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncjy00e11flta0agbb8n	cms9amf4v00028dv2ukwnqwnv	cmskwncjy00dx1flt1xp1ly5e	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncmb00eg1fltutv5xtt2	cms9amf4v00028dv2ukwnqwnv	cmskwncma00eb1fltiqgzcvoi	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncmb00eh1fltpu5d65c9	cms9amf4v00028dv2ukwnqwnv	cmskwncma00eb1fltiqgzcvoi	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncmb00ei1flt42mtduvy	cms9amf4v00028dv2ukwnqwnv	cmskwncma00eb1fltiqgzcvoi	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncmb00ej1flt7f3hxq7l	cms9amf4v00028dv2ukwnqwnv	cmskwncma00eb1fltiqgzcvoi	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncmb00ef1flt60u7179e	cms9amf4v00028dv2ukwnqwnv	cmskwncma00eb1fltiqgzcvoi	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwnco400ev1fltbr3tj452	cms9amf4v00028dv2ukwnqwnv	cmskwnco400eq1flt9bdu1e8r	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwnco400ew1flt2hfaj7sr	cms9amf4v00028dv2ukwnqwnv	cmskwnco400eq1flt9bdu1e8r	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwnco400ex1fltzk2nb13j	cms9amf4v00028dv2ukwnqwnv	cmskwnco400eq1flt9bdu1e8r	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwnco400ey1flt4dswpd9x	cms9amf4v00028dv2ukwnqwnv	cmskwnco400eq1flt9bdu1e8r	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwnco400eu1fltkv4lb383	cms9amf4v00028dv2ukwnqwnv	cmskwnco400eq1flt9bdu1e8r	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncpw00fa1flt7c8tgjg1	cms9amf4v00028dv2ukwnqwnv	cmskwncpw00f51flts13wrhbl	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncpw00fb1fltbdhxgbyh	cms9amf4v00028dv2ukwnqwnv	cmskwncpw00f51flts13wrhbl	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncpw00fc1fltu2i6n4fp	cms9amf4v00028dv2ukwnqwnv	cmskwncpw00f51flts13wrhbl	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncpw00f91fltyoa1in7q	cms9amf4v00028dv2ukwnqwnv	cmskwncpw00f51flts13wrhbl	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncsc00fn1fltpcxq8ceg	cms9amf4v00028dv2ukwnqwnv	cmskwncsb00fj1flttqibg1r8	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncu400fz1flt3atpi1pd	cms9amf4v00028dv2ukwnqwnv	cmskwncu300fu1flt4jrxdvrg	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncu400fy1fltph2e2hr0	cms9amf4v00028dv2ukwnqwnv	cmskwncu300fu1flt4jrxdvrg	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncwf00ga1fltqtrgyehd	cms9amf4v00028dv2ukwnqwnv	cmskwncwf00g61fltho1ysxzo	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gk1fltntwhanor	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gg1fltt7ghcc8e	cmskwlo9h003i1flthyu7f7qk	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gl1fltlfpxq672	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gg1fltt7ghcc8e	cmskwlo9u003l1fltzx1wvzun	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncjy00e31flt3l65acq9	cms9amf4v00028dv2ukwnqwnv	cmskwncjy00dx1flt1xp1ly5e	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gm1flt1p76gqbd	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gg1fltt7ghcc8e	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gn1flth079psgf	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gg1fltt7ghcc8e	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gt1fltqkv35f5p	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gp1fltmte9xndf	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gu1fltevm5upij	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gp1fltmte9xndf	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gv1fltacecmp1c	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gp1fltmte9xndf	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gw1flt0rsxdw8f	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gp1fltmte9xndf	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncys00gx1flt1og4js4c	cms9amf4v00028dv2ukwnqwnv	cmskwncys00gp1fltmte9xndf	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00h31fltcqgrcpsw	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00gz1fltqdnp6fyc	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00h41fltidzcwna7	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00gz1fltqdnp6fyc	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00h51fltn6ohs8c8	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00gz1fltqdnp6fyc	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00h61fltcd63ze54	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00gz1fltqdnp6fyc	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyt00h71fltpgjhhq2x	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00gz1fltqdnp6fyc	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyu00hd1flt8su0rvd8	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00h91flt3pqtvei4	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyu00he1fltuux81skk	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00h91flt3pqtvei4	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyu00hf1fltfnk2jqeu	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00h91flt3pqtvei4	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyu00hg1fltstst5nxv	cms9amf4v00028dv2ukwnqwnv	cmskwncyt00h91flt3pqtvei4	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyu00hm1fltxbqx4oln	cms9amf4v00028dv2ukwnqwnv	cmskwncyu00hi1fltxqovuhb8	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyv00hs1flt6950ovz2	cms9amf4v00028dv2ukwnqwnv	cmskwncyv00ho1fltznf7c2wr	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyv00ht1fltylzf66c0	cms9amf4v00028dv2ukwnqwnv	cmskwncyv00ho1fltznf7c2wr	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncyw00hz1flt37mbd21u	cms9amf4v00028dv2ukwnqwnv	cmskwncyw00hv1fltaogyeq8p	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
cmskwncjy00e21fltja931klt	cms9amf4v00028dv2ukwnqwnv	cmskwncjy00dx1flt1xp1ly5e	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:28:38.515	2026-08-13 11:28:38.515
psc_79876b11dbd55f98318d	cms9amf4v00028dv2ukwnqwnv	psc_cdf58c0828b80de30744	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_202978e3467f5c0a59f7	cms9amf4v00028dv2ukwnqwnv	psc_9d670bca5356047ee2fb	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_daa8652c304050724b13	cms9amf4v00028dv2ukwnqwnv	psc_41330869051f447f710d	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9cfd7b10cd86997d5db2	cms9amf4v00028dv2ukwnqwnv	psc_3e4a97143924b6eec6d1	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_554cfd8fcb0b573345cd	cms9amf4v00028dv2ukwnqwnv	psc_7cb6a57740cb3d6e1c8f	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b4b0571ca1c64d523d7a	cms9amf4v00028dv2ukwnqwnv	psc_ee46474d8f63229797cb	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_05717c9e3c58cae78647	cms9amf4v00028dv2ukwnqwnv	psc_11ae97c4bd6d08a95209	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b21a183db6400f40eeac	cms9amf4v00028dv2ukwnqwnv	psc_ce523e4a354355aaa68a	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_cea538d312747822890c	cms9amf4v00028dv2ukwnqwnv	psc_ac49ceaa0fbd7620c25a	cmskwlo92003f1flt918msrjg	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e15f9e53424c42b7dc6f	cms9amf4v00028dv2ukwnqwnv	psc_cdf58c0828b80de30744	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6b0cad5ad959f4527f78	cms9amf4v00028dv2ukwnqwnv	psc_9d670bca5356047ee2fb	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b932bb8abbf5364e96a3	cms9amf4v00028dv2ukwnqwnv	psc_41330869051f447f710d	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b45cc064d405f4d5f394	cms9amf4v00028dv2ukwnqwnv	psc_3e4a97143924b6eec6d1	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7fefed3d6b7d6cd775bd	cms9amf4v00028dv2ukwnqwnv	psc_7cb6a57740cb3d6e1c8f	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_607be25bfa851373d4fe	cms9amf4v00028dv2ukwnqwnv	psc_ee46474d8f63229797cb	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b6b00da68c2d51a7bab8	cms9amf4v00028dv2ukwnqwnv	psc_11ae97c4bd6d08a95209	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_351d5c3bef64db8bd85c	cms9amf4v00028dv2ukwnqwnv	psc_ce523e4a354355aaa68a	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_99edd0da1586c7e88d32	cms9amf4v00028dv2ukwnqwnv	psc_ac49ceaa0fbd7620c25a	cmskwlo9h003i1flthyu7f7qk	t	1	t	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_63abbcb0e5c99cf97d5a	cms9amf4v00028dv2ukwnqwnv	psc_cdf58c0828b80de30744	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6e1f88c0ebc1c4b4ae9b	cms9amf4v00028dv2ukwnqwnv	psc_9d670bca5356047ee2fb	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_06681a42b011ac81e8e6	cms9amf4v00028dv2ukwnqwnv	psc_41330869051f447f710d	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_2e9bfd4787304eb651b0	cms9amf4v00028dv2ukwnqwnv	psc_3e4a97143924b6eec6d1	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_c0b6c15d158dfd2a399f	cms9amf4v00028dv2ukwnqwnv	psc_7cb6a57740cb3d6e1c8f	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_df9bf3fb312febdd28ba	cms9amf4v00028dv2ukwnqwnv	psc_ee46474d8f63229797cb	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3719ccb4d265b8b36e45	cms9amf4v00028dv2ukwnqwnv	psc_11ae97c4bd6d08a95209	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_4153e6f3fbd641033315	cms9amf4v00028dv2ukwnqwnv	psc_ce523e4a354355aaa68a	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_34c593fa4babe6ac7f9f	cms9amf4v00028dv2ukwnqwnv	psc_ac49ceaa0fbd7620c25a	cmskwlo9u003l1fltzx1wvzun	t	1	t	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_24475dee11c4be1801cb	cms9amf4v00028dv2ukwnqwnv	psc_cdf58c0828b80de30744	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_c65eccca482937da589e	cms9amf4v00028dv2ukwnqwnv	psc_9d670bca5356047ee2fb	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9b91fb5f6ab70fd6b10d	cms9amf4v00028dv2ukwnqwnv	psc_41330869051f447f710d	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a4b48fddf1e69d3b2189	cms9amf4v00028dv2ukwnqwnv	psc_3e4a97143924b6eec6d1	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_18a12413979547d5ac7f	cms9amf4v00028dv2ukwnqwnv	psc_7cb6a57740cb3d6e1c8f	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5603a703315384d15a2a	cms9amf4v00028dv2ukwnqwnv	psc_ee46474d8f63229797cb	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_07dc467940eab9fbdd93	cms9amf4v00028dv2ukwnqwnv	psc_11ae97c4bd6d08a95209	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_37f1fc41730b5d68c7f4	cms9amf4v00028dv2ukwnqwnv	psc_ce523e4a354355aaa68a	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_89eb72cf8742a5c0c42d	cms9amf4v00028dv2ukwnqwnv	psc_ac49ceaa0fbd7620c25a	cmskwloaf003o1fltdbubsfja	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5658d70eb3dc0e86aa26	cms9amf4v00028dv2ukwnqwnv	psc_c76109244ec9026224dc	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_eedb09583a91c4c93d43	cms9amf4v00028dv2ukwnqwnv	psc_608fdcb7c5fc1c798e43	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e8b00b8b0f1335c545b5	cms9amf4v00028dv2ukwnqwnv	psc_9b21f3ec3645d5fba4a3	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e184da5e7ccbed2ff6fb	cms9amf4v00028dv2ukwnqwnv	psc_aaba9c8818054822d787	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9176fb0f93af8accb26e	cms9amf4v00028dv2ukwnqwnv	psc_c3606c4ad47557d9f386	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_948f174237881226e7a3	cms9amf4v00028dv2ukwnqwnv	psc_1ee6d894737fc13340af	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3f03d9dc3a9202abcd9f	cms9amf4v00028dv2ukwnqwnv	psc_83215886090af95ad70e	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1c910b15013041fe5623	cms9amf4v00028dv2ukwnqwnv	psc_f8d7348fc3dd53c0a394	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_31f8dd1c5513ce1ded34	cms9amf4v00028dv2ukwnqwnv	psc_fc50978b8f07f50e213c	cmskwloaw003r1fltukvq8wcv	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_04ea5c1ab5ffea487920	cms9amf4v00028dv2ukwnqwnv	psc_c76109244ec9026224dc	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5cf87bcc42f7349f22d3	cms9amf4v00028dv2ukwnqwnv	psc_608fdcb7c5fc1c798e43	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e701910cb573a29c7d76	cms9amf4v00028dv2ukwnqwnv	psc_9b21f3ec3645d5fba4a3	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_2b8a8ac96f6d8c758f8c	cms9amf4v00028dv2ukwnqwnv	psc_aaba9c8818054822d787	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_35818040b2730e3f0683	cms9amf4v00028dv2ukwnqwnv	psc_c3606c4ad47557d9f386	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d6c67483e8ebda47064d	cms9amf4v00028dv2ukwnqwnv	psc_1ee6d894737fc13340af	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1dfe66173ac2b194ded8	cms9amf4v00028dv2ukwnqwnv	psc_83215886090af95ad70e	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fc62b790edc4bced4543	cms9amf4v00028dv2ukwnqwnv	psc_f8d7348fc3dd53c0a394	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fbfd3c87ffe59343a48b	cms9amf4v00028dv2ukwnqwnv	psc_fc50978b8f07f50e213c	cmskwlobd003u1flt7fotwojl	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3eaa7c4bdc4ff8083f6e	cms9amf4v00028dv2ukwnqwnv	psc_c76109244ec9026224dc	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_aa95bd325c313d99daf7	cms9amf4v00028dv2ukwnqwnv	psc_608fdcb7c5fc1c798e43	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0865f6c19457071f2400	cms9amf4v00028dv2ukwnqwnv	psc_9b21f3ec3645d5fba4a3	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6279bf2dc28f22f4e2e8	cms9amf4v00028dv2ukwnqwnv	psc_aaba9c8818054822d787	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_acab941be89c0a0d8561	cms9amf4v00028dv2ukwnqwnv	psc_c3606c4ad47557d9f386	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1248aa3414657e690f47	cms9amf4v00028dv2ukwnqwnv	psc_1ee6d894737fc13340af	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_076d130779c212da9ee7	cms9amf4v00028dv2ukwnqwnv	psc_83215886090af95ad70e	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f8510dd1d0991b607bca	cms9amf4v00028dv2ukwnqwnv	psc_f8d7348fc3dd53c0a394	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_063252896c09a5cf3d4c	cms9amf4v00028dv2ukwnqwnv	psc_fc50978b8f07f50e213c	cmskwlobt003x1fltfnkn7ka9	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a569bf07da65c4b4a134	cms9amf4v00028dv2ukwnqwnv	psc_c76109244ec9026224dc	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6667614ddcb7a6bdf435	cms9amf4v00028dv2ukwnqwnv	psc_608fdcb7c5fc1c798e43	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_86650f6a77b2e9179099	cms9amf4v00028dv2ukwnqwnv	psc_9b21f3ec3645d5fba4a3	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8a58385758abcd2dcf06	cms9amf4v00028dv2ukwnqwnv	psc_aaba9c8818054822d787	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_005d438d50a4ab53c6e4	cms9amf4v00028dv2ukwnqwnv	psc_c3606c4ad47557d9f386	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_04d94c995d94afcb718a	cms9amf4v00028dv2ukwnqwnv	psc_1ee6d894737fc13340af	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_263e550c07c00fa24f84	cms9amf4v00028dv2ukwnqwnv	psc_83215886090af95ad70e	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ab43657688b25b889c03	cms9amf4v00028dv2ukwnqwnv	psc_f8d7348fc3dd53c0a394	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b27984ca7a93fe46f210	cms9amf4v00028dv2ukwnqwnv	psc_fc50978b8f07f50e213c	cmskwloc900401flttnzqcz29	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b6070603e4917caf7e2b	cms9amf4v00028dv2ukwnqwnv	psc_c76109244ec9026224dc	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6e0ab29d490c947867c7	cms9amf4v00028dv2ukwnqwnv	psc_608fdcb7c5fc1c798e43	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9bb114c94499e72cba01	cms9amf4v00028dv2ukwnqwnv	psc_9b21f3ec3645d5fba4a3	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7280f1941dee0f103569	cms9amf4v00028dv2ukwnqwnv	psc_aaba9c8818054822d787	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_12e3bd8743e58d89b2ea	cms9amf4v00028dv2ukwnqwnv	psc_c3606c4ad47557d9f386	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_72f8080cd843159d7507	cms9amf4v00028dv2ukwnqwnv	psc_1ee6d894737fc13340af	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_c86ceaeca2d094eb002e	cms9amf4v00028dv2ukwnqwnv	psc_83215886090af95ad70e	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9d2b959c8828d4ad627d	cms9amf4v00028dv2ukwnqwnv	psc_f8d7348fc3dd53c0a394	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f401e5bd2ad6de5ed931	cms9amf4v00028dv2ukwnqwnv	psc_fc50978b8f07f50e213c	cmskwloct00431fltvqfl7etz	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_712db5ae052a7788679a	cms9amf4v00028dv2ukwnqwnv	psc_5473a208a40c985edbd0	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d77ff9fcf25ee53fbf61	cms9amf4v00028dv2ukwnqwnv	psc_581df21107826221a063	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_24b8f1548f37ab638481	cms9amf4v00028dv2ukwnqwnv	psc_50c373aa3b22dc259a11	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9dde1509f3b6b771c831	cms9amf4v00028dv2ukwnqwnv	psc_bdac536084e55e52d7ea	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_4ac74d4d951a1c412444	cms9amf4v00028dv2ukwnqwnv	psc_b9824b1abf3b30717056	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_eb0d1a4cccf1509edaf1	cms9amf4v00028dv2ukwnqwnv	psc_42527e91c178d5591912	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3b43b24eb9debfb1c06b	cms9amf4v00028dv2ukwnqwnv	psc_0a75ae95db01de279351	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e6d89d9c73689449f478	cms9amf4v00028dv2ukwnqwnv	psc_fe2ad5c3c0ca3019d65f	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_2b795f2002845d13aa3f	cms9amf4v00028dv2ukwnqwnv	psc_6d382a7f61d12a8864ed	cmskwlodn00461fltlk6bqdd6	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f72462d97d783ed54c84	cms9amf4v00028dv2ukwnqwnv	psc_5473a208a40c985edbd0	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7cf47323e5a23fe0fbae	cms9amf4v00028dv2ukwnqwnv	psc_581df21107826221a063	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5ecb19ec307009abbd95	cms9amf4v00028dv2ukwnqwnv	psc_50c373aa3b22dc259a11	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_df9cb757f8700117ca4f	cms9amf4v00028dv2ukwnqwnv	psc_bdac536084e55e52d7ea	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8d6795d2176fc2ba3fa4	cms9amf4v00028dv2ukwnqwnv	psc_b9824b1abf3b30717056	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d6df929684f0a376adc7	cms9amf4v00028dv2ukwnqwnv	psc_42527e91c178d5591912	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_500632aca00e02fc9f8c	cms9amf4v00028dv2ukwnqwnv	psc_0a75ae95db01de279351	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f296f00dbbff48b4836a	cms9amf4v00028dv2ukwnqwnv	psc_fe2ad5c3c0ca3019d65f	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d6c20a9e54288860ecdb	cms9amf4v00028dv2ukwnqwnv	psc_6d382a7f61d12a8864ed	cmskwloe400491flteg8wnyns	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_335f9225184190154b06	cms9amf4v00028dv2ukwnqwnv	psc_5473a208a40c985edbd0	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8dfe54e27cd2a896fa5d	cms9amf4v00028dv2ukwnqwnv	psc_581df21107826221a063	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_23b3b775cdead2a2802d	cms9amf4v00028dv2ukwnqwnv	psc_50c373aa3b22dc259a11	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0cc09da51b5f74d75460	cms9amf4v00028dv2ukwnqwnv	psc_bdac536084e55e52d7ea	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_16b4fd0ab5322af994f7	cms9amf4v00028dv2ukwnqwnv	psc_b9824b1abf3b30717056	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_177028aa58b8913503e7	cms9amf4v00028dv2ukwnqwnv	psc_42527e91c178d5591912	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_46dd10450b17e85c1dd7	cms9amf4v00028dv2ukwnqwnv	psc_0a75ae95db01de279351	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_54a0b01ae3adb5d0b41a	cms9amf4v00028dv2ukwnqwnv	psc_fe2ad5c3c0ca3019d65f	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a29e4dd5c7e01bd6df5c	cms9amf4v00028dv2ukwnqwnv	psc_6d382a7f61d12a8864ed	cmskwloej004c1flt81fglthv	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3b59026e95eb72ee4c96	cms9amf4v00028dv2ukwnqwnv	psc_5473a208a40c985edbd0	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_abaf19fde2dd3e8a0fcc	cms9amf4v00028dv2ukwnqwnv	psc_581df21107826221a063	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9ef9e63909d31d848ee4	cms9amf4v00028dv2ukwnqwnv	psc_50c373aa3b22dc259a11	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_252a534d9796fd38d22a	cms9amf4v00028dv2ukwnqwnv	psc_bdac536084e55e52d7ea	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5995b8480a4ed53d946b	cms9amf4v00028dv2ukwnqwnv	psc_b9824b1abf3b30717056	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3b749acf6aa337719120	cms9amf4v00028dv2ukwnqwnv	psc_42527e91c178d5591912	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e5a8c3706f6ca7681658	cms9amf4v00028dv2ukwnqwnv	psc_0a75ae95db01de279351	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a208aa977dee25f882a6	cms9amf4v00028dv2ukwnqwnv	psc_fe2ad5c3c0ca3019d65f	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ab4539326f0f54411c80	cms9amf4v00028dv2ukwnqwnv	psc_6d382a7f61d12a8864ed	cmskwlof1004f1fltnbrgkt0i	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_cff64113c3ff1f13a41e	cms9amf4v00028dv2ukwnqwnv	psc_5473a208a40c985edbd0	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_c0dfcf3079b6bc16d40b	cms9amf4v00028dv2ukwnqwnv	psc_581df21107826221a063	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d0a3ab216d22b134822d	cms9amf4v00028dv2ukwnqwnv	psc_50c373aa3b22dc259a11	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_200338c1c693dcab1284	cms9amf4v00028dv2ukwnqwnv	psc_bdac536084e55e52d7ea	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_23076af34cd0b522effe	cms9amf4v00028dv2ukwnqwnv	psc_b9824b1abf3b30717056	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_53d732142b3017ab1978	cms9amf4v00028dv2ukwnqwnv	psc_42527e91c178d5591912	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9a7b2fbb265743e4282b	cms9amf4v00028dv2ukwnqwnv	psc_0a75ae95db01de279351	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_6ead801d7d476e803aad	cms9amf4v00028dv2ukwnqwnv	psc_fe2ad5c3c0ca3019d65f	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fdf57cb4629b554463b1	cms9amf4v00028dv2ukwnqwnv	psc_6d382a7f61d12a8864ed	cmskwlofh004i1flt0qnyij87	f	1	f	1	4	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_65e4915452bdf1d1105a	cms9amf4v00028dv2ukwnqwnv	psc_8ad8ba66c1c1df97c28a	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_41a5ff0c797556484be9	cms9amf4v00028dv2ukwnqwnv	psc_fa4adfb38cedc4d9085e	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_14ba5358842da36fcf09	cms9amf4v00028dv2ukwnqwnv	psc_5175ae98f535084e5aec	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_cd26a9174c57a3b4f167	cms9amf4v00028dv2ukwnqwnv	psc_26e1b4db7c69d7ae0b07	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0b1c6d0b9e4073ad8966	cms9amf4v00028dv2ukwnqwnv	psc_4a07885cafe2363a3b26	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1e81fe3a6c4d47647697	cms9amf4v00028dv2ukwnqwnv	psc_5a23e1e3eb5d55b0b980	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b360992a8c22999a5bc4	cms9amf4v00028dv2ukwnqwnv	psc_57091f1d82b17b94d10e	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5db559205dd24ce1e210	cms9amf4v00028dv2ukwnqwnv	psc_5a0963e20cf962941316	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_38fda21845c31b2017dc	cms9amf4v00028dv2ukwnqwnv	psc_200c88ffcf3993580f96	cmskwlog0004l1fltvy49a7km	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_78be7e076dea4d3e4974	cms9amf4v00028dv2ukwnqwnv	psc_8ad8ba66c1c1df97c28a	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_da912d1de22d527c0a60	cms9amf4v00028dv2ukwnqwnv	psc_fa4adfb38cedc4d9085e	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fe236c65dd8f23444c78	cms9amf4v00028dv2ukwnqwnv	psc_5175ae98f535084e5aec	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_39314571fd6916f09188	cms9amf4v00028dv2ukwnqwnv	psc_26e1b4db7c69d7ae0b07	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8f767541873e02c238a4	cms9amf4v00028dv2ukwnqwnv	psc_4a07885cafe2363a3b26	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0dd36eb71a6be834b660	cms9amf4v00028dv2ukwnqwnv	psc_5a23e1e3eb5d55b0b980	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e1dc23fe706e7f519d68	cms9amf4v00028dv2ukwnqwnv	psc_57091f1d82b17b94d10e	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_261af04662b43bdbac35	cms9amf4v00028dv2ukwnqwnv	psc_5a0963e20cf962941316	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_cf521b8a6f8417efd932	cms9amf4v00028dv2ukwnqwnv	psc_200c88ffcf3993580f96	cmskwlogu004o1fltfohz8jj7	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7ac464efbd345673c985	cms9amf4v00028dv2ukwnqwnv	psc_8ad8ba66c1c1df97c28a	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3f76c6051083f458b117	cms9amf4v00028dv2ukwnqwnv	psc_fa4adfb38cedc4d9085e	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ab725e6f0a5dfe19ea95	cms9amf4v00028dv2ukwnqwnv	psc_5175ae98f535084e5aec	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ceea5c07401e97762b5a	cms9amf4v00028dv2ukwnqwnv	psc_26e1b4db7c69d7ae0b07	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_cd53c8469a5aee873606	cms9amf4v00028dv2ukwnqwnv	psc_4a07885cafe2363a3b26	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b5bda16cdd09153cc943	cms9amf4v00028dv2ukwnqwnv	psc_5a23e1e3eb5d55b0b980	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_1dc3d0fb0adbd45f4c40	cms9amf4v00028dv2ukwnqwnv	psc_57091f1d82b17b94d10e	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7e13fbd9fde4b505ef2c	cms9amf4v00028dv2ukwnqwnv	psc_5a0963e20cf962941316	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_88714ffb07606581a9fa	cms9amf4v00028dv2ukwnqwnv	psc_200c88ffcf3993580f96	cmskwloh7004r1fltg7jkwfj7	f	1	f	1	2	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_23cf95ed0d03b1146f45	cms9amf4v00028dv2ukwnqwnv	psc_8ad8ba66c1c1df97c28a	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_ae5fc2cc96448e94e817	cms9amf4v00028dv2ukwnqwnv	psc_fa4adfb38cedc4d9085e	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_259408fa9cf018c9af38	cms9amf4v00028dv2ukwnqwnv	psc_5175ae98f535084e5aec	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b6e63558686a23303740	cms9amf4v00028dv2ukwnqwnv	psc_26e1b4db7c69d7ae0b07	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_3cc639571ddf2f55906a	cms9amf4v00028dv2ukwnqwnv	psc_4a07885cafe2363a3b26	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d8cce7013b0123fa5a26	cms9amf4v00028dv2ukwnqwnv	psc_5a23e1e3eb5d55b0b980	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_9f27aeae75d2143a9613	cms9amf4v00028dv2ukwnqwnv	psc_57091f1d82b17b94d10e	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f609a33670322ccb9975	cms9amf4v00028dv2ukwnqwnv	psc_5a0963e20cf962941316	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e88cc67ff0285d2c26cf	cms9amf4v00028dv2ukwnqwnv	psc_200c88ffcf3993580f96	cmskwloht004u1fltct6vsspy	f	1	f	1	3	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a80edaf0259b99ee45ad	cms9amf4v00028dv2ukwnqwnv	psc_a79dd734c43906b74687	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_4b99b5772da2e8e4e2ef	cms9amf4v00028dv2ukwnqwnv	psc_82b8e0543303316b22df	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a26227e5b16c76b3cd85	cms9amf4v00028dv2ukwnqwnv	psc_d61cde5a5253f07d07df	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0d1d405422244ef1bff0	cms9amf4v00028dv2ukwnqwnv	psc_1c2cd7d28d9c3c285410	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5765104cd50864673f13	cms9amf4v00028dv2ukwnqwnv	psc_fbee75611c04246de128	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a7f5e43f84813aff75ce	cms9amf4v00028dv2ukwnqwnv	psc_a2a74c07939ba83da280	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5eba529bc6e3aa6a57d7	cms9amf4v00028dv2ukwnqwnv	psc_65211cc031af15df0334	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_30bd794d4e69c0819f9a	cms9amf4v00028dv2ukwnqwnv	psc_e0e968e841172426db18	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_d290050df9d0b784493e	cms9amf4v00028dv2ukwnqwnv	psc_8fd86923dff29617adec	cmskwloi8004x1flttwc2201a	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_e349e4c0c69100b87633	cms9amf4v00028dv2ukwnqwnv	psc_06a2a7217874242e207b	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0ac95278f7b11259cdda	cms9amf4v00028dv2ukwnqwnv	psc_4b1c940d243e5244871e	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_19c974b5d55518d20c6a	cms9amf4v00028dv2ukwnqwnv	psc_9f016bee47fbff4487d6	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_62bb3bcee5351e4bf342	cms9amf4v00028dv2ukwnqwnv	psc_891707128ae50bc32f2e	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b4c88e451349698dd0a1	cms9amf4v00028dv2ukwnqwnv	psc_7b423a3e92b3f24e0087	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7a221894cc7294b84d12	cms9amf4v00028dv2ukwnqwnv	psc_823d857f30be0fe92030	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_48d23abbc33addb27d0d	cms9amf4v00028dv2ukwnqwnv	psc_0fb4595ad0e5d3089063	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_f7b27445c1f4266a14a8	cms9amf4v00028dv2ukwnqwnv	psc_e80c6f4a5acbb6d2d563	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_01f823dbdf287e96e7f6	cms9amf4v00028dv2ukwnqwnv	psc_73f37e082c0a6a9a1e5a	cmskwloip00501fltawzq48xu	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_93044f2f150acea967e4	cms9amf4v00028dv2ukwnqwnv	psc_06a2a7217874242e207b	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_5f38d3df5a94c92ca942	cms9amf4v00028dv2ukwnqwnv	psc_4b1c940d243e5244871e	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_0fcf69cb9f19c600f4b3	cms9amf4v00028dv2ukwnqwnv	psc_9f016bee47fbff4487d6	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b1aa005707b2de8d3aec	cms9amf4v00028dv2ukwnqwnv	psc_891707128ae50bc32f2e	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fad7d11a6a7c6a2e21e0	cms9amf4v00028dv2ukwnqwnv	psc_7b423a3e92b3f24e0087	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_705e2a43f427a4b5b9b6	cms9amf4v00028dv2ukwnqwnv	psc_823d857f30be0fe92030	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_25485ac27bec840c98be	cms9amf4v00028dv2ukwnqwnv	psc_0fb4595ad0e5d3089063	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_b95c4fb05598e0be99a0	cms9amf4v00028dv2ukwnqwnv	psc_e80c6f4a5acbb6d2d563	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_71aab8134a7c49da5db1	cms9amf4v00028dv2ukwnqwnv	psc_73f37e082c0a6a9a1e5a	cmskwloj600531flt0040318r	f	1	f	1	1	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_fe01b57a6cfa34a7109d	cms9amf4v00028dv2ukwnqwnv	psc_147058a36c2b7fce07d4	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_aed9505783f145eb4244	cms9amf4v00028dv2ukwnqwnv	psc_39c690cfedff3c217c71	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_7c6b03abba71ea872d11	cms9amf4v00028dv2ukwnqwnv	psc_1744b69c38a7fc1e34d2	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_38cd73210aea283cbc84	cms9amf4v00028dv2ukwnqwnv	psc_100bb692416a02183d68	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_a35bc80af92cdce7e90f	cms9amf4v00028dv2ukwnqwnv	psc_3d4192af52813951d109	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_61cf889e0f62f90466a5	cms9amf4v00028dv2ukwnqwnv	psc_67d1bd3b738021bb56c2	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_720202ddd8614fd7a0ec	cms9amf4v00028dv2ukwnqwnv	psc_ba3d79d0984ebd9ebd58	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_90cedb641977f776b719	cms9amf4v00028dv2ukwnqwnv	psc_b2426e1aa6e1c95fe0a4	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
psc_8e36a25a831b282d813a	cms9amf4v00028dv2ukwnqwnv	psc_715602d0ae556e36ebf8	cmskwlojh00561fltyb0zemnz	t	1	t	1	0	2026-08-13 11:31:17.754	2026-08-13 11:31:17.754
\.


--
-- Data for Name: prospect_students; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.prospect_students (id, "prospectId", "firstName", "lastName", "firstNameAr", "lastNameAr", gender, "dateOfBirth", "birthPlace", "masarCode", "academicYearId", "levelId", "admissionResult", "inscriptionId", "createdAt", "updatedAt") FROM stdin;
cmsrjryye00nkyke3yymo7bjn	cmsrjryya00niyke3paua19iw	ilham	barik	\N	\N	F	2024-01-01 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	admis	cmsrjun2u00o0yke3a3327j3w	2026-08-13 13:21:59.99	2026-08-13 13:24:04.575
cmsrk97du00uuyke3xsx18sfu	cmsrk97ds00usyke37tn4tj2v	Nour	BENJELLOUN	\N	\N	F	2019-10-16 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	admis	cmsrkbpf500wryke33eucx5q5	2026-08-13 13:35:24.066	2026-08-13 13:37:20.759
cmsrk97dy00uyyke33mr2p4gp	cmsrk97ds00usyke37tn4tj2v	Reda	BENJELLOUN	\N	\N	M	2019-10-16 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	admis	cmsrkbpfe00wtyke3qqshboo9	2026-08-13 13:35:24.071	2026-08-13 13:37:20.764
cmsrk974w00t5yke3cdk4z6vu	cmsrk974p00t3yke3tly99eou	Aya	ZOUHIR	\N	\N	F	2023-03-14 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	pending	cmsrkpray013wyke3um49wolc	2026-08-13 13:35:23.744	2026-08-13 13:48:16.382
cmsrk97cv00unyke36jrl3h1u	cmsrk97ct00ulyke3u0vxzxtb	Sofia	NACIRI	\N	\N	F	2019-08-03 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrekmcw00bm14mr4rv7t04c	pending	cmsrkt2i5002mf5cwwf8sx6u7	2026-08-13 13:35:24.032	2026-08-13 13:50:50.871
cmsrk97bm00ucyke378d44qp7	cmsrk97bl00uayke3zxzwk77l	Ines	HAJJI	\N	\N	F	2020-02-27 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	pending	cmsrkt2jw002qf5cwcyvcyz02	2026-08-13 13:35:23.987	2026-08-13 13:50:50.929
cmsrk97bu00ugyke3xjgj7h3m	cmsrk97bl00uayke3zxzwk77l	Walid	HAJJI	\N	\N	M	2020-02-27 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	pending	cmsrkt2k2002tf5cw2oi628jn	2026-08-13 13:35:23.994	2026-08-13 13:50:50.935
cmsrk97ag00u5yke3jdcg1kf9	cmsrk97ae00u3yke3pbfdy229	Amine	BELKADI	\N	\N	M	2020-05-12 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrek4hw00bk14mr5jk76k9m	pending	cmsrkt2lc002xf5cwucbltcyj	2026-08-13 13:35:23.944	2026-08-13 13:50:50.982
cmsrk979t00tyyke3yo0hwc9w	cmsrk979s00twyke3lqaykjpb	Malak	KETTANI	\N	\N	F	2021-11-05 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	pending	cmsrkt2mh0031f5cw00qpla7u	2026-08-13 13:35:23.921	2026-08-13 13:50:51.022
cmsrk979v00u0yke3n0i78j4k	cmsrk979s00twyke3lqaykjpb	Zakaria	KETTANI	\N	\N	M	2021-11-05 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	pending	cmsrkt2mo0034f5cwk58qgmpe	2026-08-13 13:35:23.924	2026-08-13 13:50:51.029
cmsrk978s00ttyke3cflmer40	cmsrk978r00tryke3n43jhthj	Yassine	SEKKAT	\N	\N	M	2021-09-30 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrejpa100bi14mr63n349g5	pending	cmsrkt2o00038f5cw9xuzcirp	2026-08-13 13:35:23.885	2026-08-13 13:50:51.076
cmsrk977z00tmyke3vujn9lwy	cmsrk977y00tkyke3tin12bwe	Sarah	OUAZZANI	\N	\N	F	2022-04-18 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	pending	cmsrkt2pi003cf5cw1133l6a3	2026-08-13 13:35:23.855	2026-08-13 13:50:51.13
cmsrk978200toyke3d1xrs01v	cmsrk977y00tkyke3tin12bwe	Ilyas	OUAZZANI	\N	\N	M	2022-04-18 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	pending	cmsrkt2pn003ff5cw6lpgf740	2026-08-13 13:35:23.858	2026-08-13 13:50:51.137
cmsrk977100thyke3plcnkcmf	cmsrk977000tfyke3hoy8j2an	Rayan	EL FASSI	\N	\N	M	2022-06-09 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsrej8e300bg14mr9ebfe6c5	pending	cmsrkt2qv003jf5cwutxai7fj	2026-08-13 13:35:23.822	2026-08-13 13:50:51.179
cmsrk976a00tayke3eiu9kkde	cmsrk976800t8yke37zefepsq	Adam	BOUKHRIS	\N	\N	M	2023-01-22 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	pending	cmsrkt2sa003nf5cwrxrz1e53	2026-08-13 13:35:23.795	2026-08-13 13:50:51.23
cmsrk976e00tcyke3xiwn95ae	cmsrk976800t8yke37zefepsq	Lina	BOUKHRIS	\N	\N	F	2023-01-22 00:00:00	\N	\N	cms9cgdpo0001cqws38whhybl	cmsreivmh00be14mrhqbtir6a	pending	cmsrkt2sf003qf5cwsoo5fmw6	2026-08-13 13:35:23.798	2026-08-13 13:50:51.236
\.


--
-- Data for Name: receipts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.receipts (id, "schoolId", "factureId", number, amount, "issuedAt", "createdAt") FROM stdin;
cmsrkiemv00zqyke31uuz6tjm	cms9amf4v00028dv2ukwnqwnv	cmsrkfj5e00wwyke34wb3lmag	REC-2026-0002	4500.00	2026-08-13 13:42:33.367	2026-08-13 13:42:33.367
cmsrkkc1c012qyke35nk3tzyd	cms9amf4v00028dv2ukwnqwnv	cmsrkj3ic0101yke3vnxbf89o	REC-2026-0003	4500.00	2026-08-13 13:44:03.313	2026-08-13 13:44:03.313
cmsrjx37300r4yke3rjsnuqp9	cms9amf4v00028dv2ukwnqwnv	cmsrjvwl700o5yke3csuqf7ou	REC-2026-0001	2900.00	2026-08-13 13:25:58.767	2026-08-13 13:25:58.767
cmsrkt3rk006xf5cwfru6fpsc	cms9amf4v00028dv2ukwnqwnv	cmsrkt3230048f5cwp1hzehsd	REC-2026-0006	0.00	2026-08-13 13:50:52.497	2026-08-13 13:50:52.497
cmsrkt3st0078f5cwgm07olof	cms9amf4v00028dv2ukwnqwnv	cmsrkt34x004ff5cwo2cc0g23	REC-2026-0007	0.00	2026-08-13 13:50:52.541	2026-08-13 13:50:52.541
cmsrkt3u7007jf5cwtxbixihc	cms9amf4v00028dv2ukwnqwnv	cmsrkt36p004mf5cwzu6qi53z	REC-2026-0008	0.00	2026-08-13 13:50:52.591	2026-08-13 13:50:52.591
cmsrkt3v4007sf5cwzxrmhmxg	cms9amf4v00028dv2ukwnqwnv	cmsrkt38z004tf5cw8abtxpa6	REC-2026-0009	0.00	2026-08-13 13:50:52.625	2026-08-13 13:50:52.625
cmsrkt3wj0083f5cwz3h9o8g6	cms9amf4v00028dv2ukwnqwnv	cmsrkt3b60050f5cwr96h4ylb	REC-2026-0010	0.00	2026-08-13 13:50:52.676	2026-08-13 13:50:52.676
cmsrkt3xw008ef5cwsmk5unqn	cms9amf4v00028dv2ukwnqwnv	cmsrkt3cy0057f5cwdur65231	REC-2026-0011	0.00	2026-08-13 13:50:52.725	2026-08-13 13:50:52.725
cmsrkt3zp008yf5cwghpf5o1p	cms9amf4v00028dv2ukwnqwnv	cmsrkt3g1005lf5cw6o3zmhwt	REC-2026-0013	0.00	2026-08-13 13:50:52.79	2026-08-13 13:50:52.79
cmsrkt40n0099f5cw1o9ee384	cms9amf4v00028dv2ukwnqwnv	cmsrkt3j7005sf5cwxvkjulx9	REC-2026-0014	0.00	2026-08-13 13:50:52.824	2026-08-13 13:50:52.824
cmsrkt41p009if5cw3b7j3rwk	cms9amf4v00028dv2ukwnqwnv	cmsrkt3lg005zf5cwj0cm9kpb	REC-2026-0015	0.00	2026-08-13 13:50:52.861	2026-08-13 13:50:52.861
cmsrkt42n009tf5cwx29ecksm	cms9amf4v00028dv2ukwnqwnv	cmsrkt3n70066f5cw3y3vlj6c	REC-2026-0016	0.00	2026-08-13 13:50:52.896	2026-08-13 13:50:52.896
cmsrkugwt00bmf5cwdqviyz3g	cms9amf4v00028dv2ukwnqwnv	cmsrkugvs00bhf5cwsejs1sdd	REC-2026-0017	0.00	2026-08-13 13:51:56.19	2026-08-13 13:51:56.19
cmsrkt3yt008nf5cwkkt1at8r	cms9amf4v00028dv2ukwnqwnv	cmsrkt3eg005ef5cws9iqz2i4	REC-2026-0012	3800.00	2026-08-13 13:50:52.757	2026-08-13 13:50:52.757
cmsrkt3pa006df5cwyj1b0afj	cms9amf4v00028dv2ukwnqwnv	cmsrkt2vx003uf5cwrcqy1py0	REC-2026-0004	3000.00	2026-08-13 13:50:52.415	2026-08-13 13:50:52.415
cmsrkt3qk006of5cwi2ixxu6a	cms9amf4v00028dv2ukwnqwnv	cmsrkt2zg0041f5cw1c8mzg49	REC-2026-0005	3000.00	2026-08-13 13:50:52.461	2026-08-13 13:50:52.461
\.


--
-- Data for Name: recouvrement_actions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.recouvrement_actions (id, "schoolId", "inscriptionId", action, result, state, period, "amountDue", "actedAt", remark, "promisedAt", "promisedAmount", "nextActionAt", "studentLabel", "parentLabel", "parentPhone", "userId", "employeeId", "collaboratorLabel", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: school_holidays; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.school_holidays (id, "schoolId", "academicYearId", title, kind, "startDate", "endDate", cycle, "createdAt", "updatedAt") FROM stdin;
cmsrept0000e614mrk9awc1fd	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	FET DE MASIRA	ferie	2026-09-02 00:00:00	2026-09-02 00:00:00	\N	2026-08-13 11:00:20.88	2026-08-13 11:00:20.88
\.


--
-- Data for Name: student_exit_documents; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_exit_documents (id, "decisionId", "documentTypeId", "handedOver", "objectKey", "fileName", "handedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: student_guardians; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.student_guardians (id, "studentId", "parentId", relationship, "isPrimary", "createdAt", "updatedAt") FROM stdin;
cmsrjx37p00rayke3yvlp7byo	cmsrjx37j00r8yke35cbemu6h	cmsrjx37a00r6yke3lvczd4d3	tuteur	t	2026-08-13 13:25:58.789	2026-08-13 13:25:58.789
cmsrkien900zwyke34948dyg1	cmsrkien700zuyke3amvyuaur	cmsrkien200zsyke3riw9r95z	tuteur	t	2026-08-13 13:42:33.381	2026-08-13 13:42:33.381
cmsrkkc1l012uyke3dgcb92b7	cmsrkkc1g012syke3ivzdl6fw	cmsrkien200zsyke3riw9r95z	tuteur	t	2026-08-13 13:44:03.321	2026-08-13 13:44:03.321
cmsrkt3pn006jf5cwnr41yfke	cmsrkt3pl006hf5cwdq05hcrr	cmsrkt3pf006ff5cwdty663qv	tuteur	t	2026-08-13 13:50:52.427	2026-08-13 13:50:52.427
cmsrkt3qo006sf5cwyqlanhwq	cmsrkt3qn006qf5cws2cy6dm5	cmsrkt3pf006ff5cwdty663qv	tuteur	t	2026-08-13 13:50:52.465	2026-08-13 13:50:52.465
cmsrkt3rt0073f5cwtu2aq2wx	cmsrkt3rs0071f5cwgkrohmn3	cmsrkt3rn006zf5cwh5bvksrq	tuteur	t	2026-08-13 13:50:52.506	2026-08-13 13:50:52.506
cmsrkt3t4007ef5cw2vl06txa	cmsrkt3t2007cf5cw6gtsqk6z	cmsrkt3sx007af5cw3cn47sb7	tuteur	t	2026-08-13 13:50:52.552	2026-08-13 13:50:52.552
cmsrkt3ub007nf5cw20zqlrbm	cmsrkt3ua007lf5cwui13dky2	cmsrkt3sx007af5cw3cn47sb7	tuteur	t	2026-08-13 13:50:52.596	2026-08-13 13:50:52.596
cmsrkt3vc007yf5cwnjcr8hmy	cmsrkt3va007wf5cwg75bx2id	cmsrkt3v7007uf5cwbgqnblt7	tuteur	t	2026-08-13 13:50:52.632	2026-08-13 13:50:52.632
cmsrkt3wt0089f5cwf8whxgv8	cmsrkt3wr0087f5cws63to8k3	cmsrkt3wm0085f5cwyk4mf2ee	tuteur	t	2026-08-13 13:50:52.685	2026-08-13 13:50:52.685
cmsrkt3y0008if5cwpbokyq0y	cmsrkt3xz008gf5cwp9i98cbb	cmsrkt3wm0085f5cwyk4mf2ee	tuteur	t	2026-08-13 13:50:52.729	2026-08-13 13:50:52.729
cmsrkt3z1008tf5cwzjksyug4	cmsrkt3yz008rf5cwxc9zfiic	cmsrkt3yw008pf5cwrea78sgp	tuteur	t	2026-08-13 13:50:52.765	2026-08-13 13:50:52.765
cmsrkt3zx0094f5cw66yfez47	cmsrkt3zv0092f5cwhrsjo9vj	cmsrkt3zs0090f5cwr1kfb27n	tuteur	t	2026-08-13 13:50:52.797	2026-08-13 13:50:52.797
cmsrkt40r009df5cwzn93zw4f	cmsrkt40q009bf5cw92nsquw7	cmsrkt3zs0090f5cwr1kfb27n	tuteur	t	2026-08-13 13:50:52.827	2026-08-13 13:50:52.827
cmsrkt41x009of5cwhbzr2lt2	cmsrkt41v009mf5cw40op2nti	cmsrkt41s009kf5cwqrunytxj	tuteur	t	2026-08-13 13:50:52.869	2026-08-13 13:50:52.869
cmsrkt42v009zf5cw8ktzxvgo	cmsrkt42t009xf5cwi87hp2gs	cmsrkt42q009vf5cwxi1i7h5w	tuteur	t	2026-08-13 13:50:52.903	2026-08-13 13:50:52.903
\.


--
-- Data for Name: teaching_assignments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.teaching_assignments (id, "schoolId", "academicYearId", "employeeId", "classId", "createdAt", "updatedAt", "uniteId") FROM stdin;
cmsrlh3d000v9f5cwi7iwyl0d	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj14g900dzyke3b32lu26x	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:09:31.716	2026-08-13 14:09:31.716	cmskwlo5a00301flt3vt4008x
cmsrlh3dm00vbf5cwo7j4wwgf	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj14dj00dsyke3a1k9ayme	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:09:31.738	2026-08-13 14:09:31.738	cmskwlo5p00321flt3zrjfasf
cmsrlh3e500vdf5cwnid0b8ag	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj149u00dcyke3vx8nxlmo	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:09:31.757	2026-08-13 14:09:31.757	cmskwlo6700341fltrezp3w77
cmsrlh3et00vff5cw3lr1jf99	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj148q00d8yke3wghicsks	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:09:31.781	2026-08-13 14:09:31.781	cmskwlo6n00361fltvj84yo1p
cmsrlh3fs00vhf5cwfsk8w6y8	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj14g900dzyke3b32lu26x	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:09:31.816	2026-08-13 14:09:31.816	cmskwlo5a00301flt3vt4008x
cmsrlh3go00vjf5cwfrvl30rd	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj149u00dcyke3vx8nxlmo	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:09:31.848	2026-08-13 14:09:31.848	cmskwlo6700341fltrezp3w77
cmsrlh3hm00vlf5cw3iiyik40	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj148q00d8yke3wghicsks	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:09:31.882	2026-08-13 14:09:31.882	cmskwlo6n00361fltvj84yo1p
cmsrlh3i900vnf5cwjs6atf3f	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj14g900dzyke3b32lu26x	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:09:31.906	2026-08-13 14:09:31.906	cmskwlo5a00301flt3vt4008x
cmsrlh3is00vpf5cwn473td7k	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj149u00dcyke3vx8nxlmo	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:09:31.925	2026-08-13 14:09:31.925	cmskwlo6700341fltrezp3w77
cmsrlh3ji00vrf5cwekhbyy1q	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj148q00d8yke3wghicsks	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:09:31.95	2026-08-13 14:09:31.95	cmskwlo6n00361fltvj84yo1p
cmsrlh3kc00vtf5cw8w53xjtf	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj149u00dcyke3vx8nxlmo	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:09:31.98	2026-08-13 14:09:31.98	cmskwlo6700341fltrezp3w77
cmsrlh3lb00vvf5cwp6boqt6u	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj148q00d8yke3wghicsks	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:09:32.015	2026-08-13 14:09:32.015	cmskwlo6n00361fltvj84yo1p
cmsrlh3m700vxf5cwhny3pf7t	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrj148q00d8yke3wghicsks	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:09:32.047	2026-08-13 14:09:32.047	cmskwlo6n00361fltvj84yo1p
cmsrlkw9f0111f5cwnqi3kad3	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:12:29.139	2026-08-13 14:12:29.139	cmskwlo6z00381flt759c1q81
cmsrlkwa80113f5cw4xdzz63k	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:12:29.169	2026-08-13 14:12:29.169	cmskwlo7l003a1flt94lktm48
cmsrlkwat0115f5cwistod1t3	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp2800zwf5cwaoqhhk3q	cmsrkxcc200e7f5cw7pmazkyb	2026-08-13 14:12:29.189	2026-08-13 14:12:29.189	cmskwlo81003c1flt1tvosri0
cmsrlkwby0119f5cwj4kuixj7	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:12:29.23	2026-08-13 14:12:29.23	cmskwlo6z00381flt759c1q81
cmsrlkwci011bf5cwn2nn4sqm	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:12:29.25	2026-08-13 14:12:29.25	cmskwlo7l003a1flt94lktm48
cmsrlkwd0011df5cwwnre981y	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp2800zwf5cwaoqhhk3q	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:12:29.268	2026-08-13 14:12:29.268	cmskwlo81003c1flt1tvosri0
cmsrlkwe1011ff5cwevxqlayk	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkov600zdf5cwkau0vw7b	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:12:29.305	2026-08-13 14:12:29.305	cmskwlo5p00321flt3zrjfasf
cmsrlkwek011hf5cwtaddmcm9	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:12:29.324	2026-08-13 14:12:29.324	cmskwlo6z00381flt759c1q81
cmsrlkwf5011jf5cwcyy99kpz	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:12:29.345	2026-08-13 14:12:29.345	cmskwlo7l003a1flt94lktm48
cmsrlkwfp011lf5cw8o73vnfd	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp2800zwf5cwaoqhhk3q	cmsrkzgf400edf5cw084z1s5c	2026-08-13 14:12:29.365	2026-08-13 14:12:29.365	cmskwlo81003c1flt1tvosri0
cmsrlkwgu011pf5cw08wuztmo	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkoxw00zif5cwkt0dejzx	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:12:29.406	2026-08-13 14:12:29.406	cmskwlo5p00321flt3zrjfasf
cmsrlkwha011rf5cwzkayyp97	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:12:29.423	2026-08-13 14:12:29.423	cmskwlo6z00381flt759c1q81
cmsrlkwhv011tf5cw9kqv71ht	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:12:29.443	2026-08-13 14:12:29.443	cmskwlo7l003a1flt94lktm48
cmsrlkwii011vf5cwxya85ozn	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp2800zwf5cwaoqhhk3q	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:12:29.467	2026-08-13 14:12:29.467	cmskwlo81003c1flt1tvosri0
cmsrlkwj3011xf5cwbiu1mrof	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkov600zdf5cwkau0vw7b	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:12:29.487	2026-08-13 14:12:29.487	cmskwlo5p00321flt3zrjfasf
cmsrlkwk90121f5cwpxrfkoir	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:12:29.53	2026-08-13 14:12:29.53	cmskwlo6z00381flt759c1q81
cmsrlkwku0123f5cw3qz0qhzu	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp4f0101f5cwe662quej	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:12:29.55	2026-08-13 14:12:29.55	cmskwlo7l003a1flt94lktm48
cmsrlkwli0125f5cweo1ewd3f	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkp2800zwf5cwaoqhhk3q	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:12:29.574	2026-08-13 14:12:29.574	cmskwlo81003c1flt1tvosri0
cmsrlkwjn011zf5cwsx8crnnv	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkozk00zof5cw3t7bjicw	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:12:29.507	2026-08-13 14:13:23.821	cmskwlo6700341fltrezp3w77
cmsrlkwbc0117f5cw880df2r4	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkoxw00zif5cwkt0dejzx	cmsrkxz8i00eaf5cwfxmg1n5v	2026-08-13 14:12:29.208	2026-08-13 14:13:23.872	cmskwlo5p00321flt3zrjfasf
cmsrlicab00wtf5cwjrfvtq72	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkoxw00zif5cwkt0dejzx	cmsrl1bt500ejf5cwtn904918	2026-08-13 14:10:29.939	2026-08-13 14:13:23.922	cmskwlo5a00301flt3vt4008x
cmsrlkwga011nf5cwrsbe99en	cms9amf4v00028dv2ukwnqwnv	cms9cgdpo0001cqws38whhybl	cmsrlkoxw00zif5cwkt0dejzx	cmsrl0wfp00egf5cwfx7zou4k	2026-08-13 14:12:29.386	2026-08-13 14:13:23.955	cmskwlo5a00301flt3vt4008x
\.


--
-- Data for Name: test_templates; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.test_templates (id, "schoolId", "levelId", title, "isActive", "createdAt", "updatedAt") FROM stdin;
cmsrfyye700t914mrhz9mu6bt	cms9amf4v00028dv2ukwnqwnv	cmsrek4hw00bk14mr5jk76k9m	Test d'admission — CP	t	2026-08-13 11:35:27.391	2026-08-13 11:37:28.463
cmsrg1jtx00um14mrjc2djkv5	cms9amf4v00028dv2ukwnqwnv	cmsrekmcw00bm14mr4rv7t04c	Test d'admission — CE1	t	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
\.


--
-- Data for Name: test_attempts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.test_attempts (id, "inscriptionId", "templateId", token, status, score, "maxScore", "scorePercent", "submittedAt", "createdAt", "updatedAt", "prospectStudentId") FROM stdin;
cmsrjryyo00nmyke3mio0gbdx	\N	cmsrfyye700t914mrhz9mu6bt	f_yMZkxe8N2RLXV2wmKAFQQF8oHKub26	submitted	10	12	83.33	2026-08-13 13:23:22.492	2026-08-13 13:22:00	2026-08-13 13:23:22.493	cmsrjryye00nkyke3yymo7bjn
cmsrk97ak00u7yke3uj0z2zek	\N	cmsrfyye700t914mrhz9mu6bt	0gaMfmG4h6Bj6_YtpScwekOJWER4bitm	pending	\N	\N	\N	\N	2026-08-13 13:35:23.949	2026-08-13 13:35:23.949	cmsrk97ag00u5yke3jdcg1kf9
cmsrk97bq00ueyke30zc8mj1d	\N	cmsrfyye700t914mrhz9mu6bt	1clpJTx8onyee1Zy9Fe5SgCn9478j0gc	pending	\N	\N	\N	\N	2026-08-13 13:35:23.99	2026-08-13 13:35:23.99	cmsrk97bm00ucyke378d44qp7
cmsrk97by00uiyke3gezw9t9q	\N	cmsrfyye700t914mrhz9mu6bt	2UUZ0kqpPiPfBxln2W0PoXPoxrXbdpfs	pending	\N	\N	\N	\N	2026-08-13 13:35:23.999	2026-08-13 13:35:23.999	cmsrk97bu00ugyke3xjgj7h3m
cmsrk97d000upyke3swng0301	\N	cmsrg1jtx00um14mrjc2djkv5	KSFGitAZkMqzrfEF6xHSChvs_FXQVgfs	pending	\N	\N	\N	\N	2026-08-13 13:35:24.036	2026-08-13 13:35:24.036	cmsrk97cv00unyke36jrl3h1u
cmsrk97dx00uwyke3b1pchso9	\N	cmsrg1jtx00um14mrjc2djkv5	_GmRugjytLXghPaKUSOGHT6XCCWaKMx3	pending	\N	\N	\N	\N	2026-08-13 13:35:24.07	2026-08-13 13:35:24.07	cmsrk97du00uuyke3xsx18sfu
cmsrk97e100v0yke3bj2t9tuu	\N	cmsrg1jtx00um14mrjc2djkv5	VPijpzWukAfvqTLjykBQVwL3iaORPzBi	pending	\N	\N	\N	\N	2026-08-13 13:35:24.074	2026-08-13 13:35:24.074	cmsrk97dy00uyyke33mr2p4gp
\.


--
-- Data for Name: test_questions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.test_questions (id, "templateId", text, note, points, "order", "createdAt", "updatedAt") FROM stdin;
cmsrg1jsw00th14mr8ct19mrt	cmsrfyye700t914mrhz9mu6bt	Combien y a-t-il de doigts sur une main ?	\N	1	0	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00tl14mrt4zzhng2	cmsrfyye700t914mrhz9mu6bt	Quelle est la couleur du ciel par beau temps ?	\N	1	1	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00tp14mrkzrvkwrh	cmsrfyye700t914mrhz9mu6bt	1 + 1 = ?	\N	1	2	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00tt14mrwb50n9he	cmsrfyye700t914mrhz9mu6bt	Quel nombre vient juste après 7 ?	\N	1	3	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00tx14mrf110k63u	cmsrfyye700t914mrhz9mu6bt	كم عدد أيام الأسبوع ؟	\N	1	4	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00u114mrs4srudpg	cmsrfyye700t914mrhz9mu6bt	Quelle forme a une balle ?	\N	1	5	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00u514mr4fn09s53	cmsrfyye700t914mrhz9mu6bt	Quelle lettre commence le mot « maman » ?	\N	1	6	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00u914mra3z81ckj	cmsrfyye700t914mrhz9mu6bt	ما هو الحرف الأول في كلمة « أرنب » ؟	\N	1	7	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00ud14mr44y8kh24	cmsrfyye700t914mrhz9mu6bt	Range du plus petit au plus grand : 3, 1, 2	\N	2	8	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jsw00uh14mrt818fscm	cmsrfyye700t914mrhz9mu6bt	Combien font 2 + 3 ?	\N	2	9	2026-08-13 11:37:28.448	2026-08-13 11:37:28.448
cmsrg1jtx00un14mr1t3dngl1	cmsrg1jtx00um14mrjc2djkv5	5 + 4 = ?	\N	1	0	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jtx00ur14mrxojbpowa	cmsrg1jtx00um14mrjc2djkv5	12 - 5 = ?	\N	1	1	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jtx00uv14mrlwjzibr9	cmsrg1jtx00um14mrjc2djkv5	Quel est le double de 6 ?	\N	1	2	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jtx00uz14mrmw8hn9hb	cmsrg1jtx00um14mrjc2djkv5	Combien y a-t-il de dizaines dans 34 ?	\N	1	3	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jtx00v314mrrslu810a	cmsrg1jtx00um14mrjc2djkv5	Complète : le contraire de « grand » est …	\N	1	4	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00v714mr3vlvu583	cmsrg1jtx00um14mrjc2djkv5	Dans la phrase « le chat dort », quel est le verbe ?	\N	1	5	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00vb14mr9gacu8lz	cmsrg1jtx00um14mrjc2djkv5	اقرأ : « ذهب الولد إلى المدرسة ». إلى أين ذهب الولد ؟	\N	1	6	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00vf14mrhi60nofq	cmsrg1jtx00um14mrjc2djkv5	كم يساوي ٧ + ٦ ؟	\N	1	7	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00vj14mr8d1j066r	cmsrg1jtx00um14mrjc2djkv5	Combien de côtés a un triangle ?	\N	1	8	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00vn14mrfm2pz89j	cmsrg1jtx00um14mrjc2djkv5	Quel mois vient après janvier ?	\N	1	9	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00vr14mriadhy6v7	cmsrg1jtx00um14mrjc2djkv5	Range dans l’ordre croissant : 15, 9, 21	\N	2	10	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
cmsrg1jty00vv14mr1spkt78q	cmsrg1jtx00um14mrjc2djkv5	Un cahier coûte 8 DH. Combien coûtent 2 cahiers ?	\N	2	11	2026-08-13 11:37:28.485	2026-08-13 11:37:28.485
\.


--
-- Data for Name: test_answers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.test_answers (id, "attemptId", "questionId", "selectedOptionIds", "awardedPoints", "createdAt") FROM stdin;
cmsrjtqlo00noyke30xcl62l2	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00th14mr8ct19mrt	{cmsrg1jsw00tj14mrxqy065g6}	1	2026-08-13 13:23:22.476
cmsrjtqlo00npyke3pejq0aba	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00tl14mrt4zzhng2	{cmsrg1jsw00tm14mrrt1pyt8f}	1	2026-08-13 13:23:22.476
cmsrjtqlo00nqyke3uj1us0xg	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00tp14mrkzrvkwrh	{cmsrg1jsw00tq14mrsc9g5ooq}	1	2026-08-13 13:23:22.476
cmsrjtqlo00nryke3lgmqjsor	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00tt14mrwb50n9he	{cmsrg1jsw00tv14mrtkheq6qq}	1	2026-08-13 13:23:22.476
cmsrjtqlo00nsyke33qb2bh4m	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00tx14mrf110k63u	{cmsrg1jsw00tz14mrosy5b20c}	1	2026-08-13 13:23:22.476
cmsrjtqlo00ntyke3fqx0m0yq	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00u114mrs4srudpg	{cmsrg1jsw00u314mrpotle3ko}	1	2026-08-13 13:23:22.476
cmsrjtqlo00nuyke3z3xhrw1e	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00u514mr4fn09s53	{cmsrg1jsw00u714mribm2dv2k}	1	2026-08-13 13:23:22.476
cmsrjtqlo00nvyke3jc88j17m	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00u914mra3z81ckj	{cmsrg1jsw00ua14mrs40bi6l3}	1	2026-08-13 13:23:22.476
cmsrjtqlo00nwyke3su9q746q	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00ud14mr44y8kh24	{cmsrg1jsw00ue14mrfl7gkfou,cmsrg1jsw00ug14mruqbslw4k}	0	2026-08-13 13:23:22.476
cmsrjtqlo00nxyke3d2qyzmhd	cmsrjryyo00nmyke3mio0gbdx	cmsrg1jsw00uh14mrt818fscm	{cmsrg1jsw00uj14mrt54yj5pl}	2	2026-08-13 13:23:22.476
\.


--
-- Data for Name: test_options; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.test_options (id, "questionId", text, "isCorrect", "order") FROM stdin;
cmsrg1jsw00ti14mrhvfe0enl	cmsrg1jsw00th14mr8ct19mrt	4	f	0
cmsrg1jsw00tj14mrxqy065g6	cmsrg1jsw00th14mr8ct19mrt	5	t	1
cmsrg1jsw00tk14mrxgd6yssj	cmsrg1jsw00th14mr8ct19mrt	6	f	2
cmsrg1jsw00tm14mrrt1pyt8f	cmsrg1jsw00tl14mrt4zzhng2	Bleu	t	0
cmsrg1jsw00tn14mr5gxf8amv	cmsrg1jsw00tl14mrt4zzhng2	Vert	f	1
cmsrg1jsw00to14mrqbf8qitx	cmsrg1jsw00tl14mrt4zzhng2	Rouge	f	2
cmsrg1jsw00tq14mrsc9g5ooq	cmsrg1jsw00tp14mrkzrvkwrh	2	t	0
cmsrg1jsw00tr14mrumof1kaz	cmsrg1jsw00tp14mrkzrvkwrh	3	f	1
cmsrg1jsw00ts14mrfep0vn9i	cmsrg1jsw00tp14mrkzrvkwrh	11	f	2
cmsrg1jsw00tu14mrwwysr90u	cmsrg1jsw00tt14mrwb50n9he	6	f	0
cmsrg1jsw00tv14mrtkheq6qq	cmsrg1jsw00tt14mrwb50n9he	8	t	1
cmsrg1jsw00tw14mr2y41wmqr	cmsrg1jsw00tt14mrwb50n9he	9	f	2
cmsrg1jsw00ty14mr7fk0ce1h	cmsrg1jsw00tx14mrf110k63u	5	f	0
cmsrg1jsw00tz14mrosy5b20c	cmsrg1jsw00tx14mrf110k63u	7	t	1
cmsrg1jsw00u014mrojz1c1eh	cmsrg1jsw00tx14mrf110k63u	10	f	2
cmsrg1jsw00u214mr6y976gi7	cmsrg1jsw00u114mrs4srudpg	Un carré	f	0
cmsrg1jsw00u314mrpotle3ko	cmsrg1jsw00u114mrs4srudpg	Un rond	t	1
cmsrg1jsw00u414mrfj0wiw7w	cmsrg1jsw00u114mrs4srudpg	Un triangle	f	2
cmsrg1jsw00u614mrf9je8k8z	cmsrg1jsw00u514mr4fn09s53	P	f	0
cmsrg1jsw00u714mribm2dv2k	cmsrg1jsw00u514mr4fn09s53	M	t	1
cmsrg1jsw00u814mrkko630at	cmsrg1jsw00u514mr4fn09s53	B	f	2
cmsrg1jsw00ua14mrs40bi6l3	cmsrg1jsw00u914mra3z81ckj	أ	t	0
cmsrg1jsw00ub14mrfmveb3lr	cmsrg1jsw00u914mra3z81ckj	ب	f	1
cmsrg1jsw00uc14mrb5lfngbc	cmsrg1jsw00u914mra3z81ckj	ر	f	2
cmsrg1jsw00ue14mrfl7gkfou	cmsrg1jsw00ud14mr44y8kh24	1 - 2 - 3	f	0
cmsrg1jsw00uf14mrstth4k4g	cmsrg1jsw00ud14mr44y8kh24	3 - 2 - 1	f	1
cmsrg1jsw00ug14mruqbslw4k	cmsrg1jsw00ud14mr44y8kh24	1 - 2 - 3	t	2
cmsrg1jsw00ui14mrho0kg9qy	cmsrg1jsw00uh14mrt818fscm	4	f	0
cmsrg1jsw00uj14mrt54yj5pl	cmsrg1jsw00uh14mrt818fscm	5	t	1
cmsrg1jsw00uk14mrfbohaa3c	cmsrg1jsw00uh14mrt818fscm	6	f	2
cmsrg1jtx00uo14mr2hkb356r	cmsrg1jtx00un14mr1t3dngl1	8	f	0
cmsrg1jtx00up14mrxlles6nt	cmsrg1jtx00un14mr1t3dngl1	9	t	1
cmsrg1jtx00uq14mr1p61sj5f	cmsrg1jtx00un14mr1t3dngl1	10	f	2
cmsrg1jtx00us14mrtsf02n9b	cmsrg1jtx00ur14mrxojbpowa	7	t	0
cmsrg1jtx00ut14mr8mtjnm92	cmsrg1jtx00ur14mrxojbpowa	6	f	1
cmsrg1jtx00uu14mrnlb75ota	cmsrg1jtx00ur14mrxojbpowa	8	f	2
cmsrg1jtx00uw14mrpufww318	cmsrg1jtx00uv14mrlwjzibr9	12	t	0
cmsrg1jtx00ux14mr118vl0xm	cmsrg1jtx00uv14mrlwjzibr9	10	f	1
cmsrg1jtx00uy14mr8y0mry0q	cmsrg1jtx00uv14mrlwjzibr9	16	f	2
cmsrg1jtx00v014mrkwm7pz78	cmsrg1jtx00uz14mrmw8hn9hb	4	f	0
cmsrg1jtx00v114mrt9xzmkn0	cmsrg1jtx00uz14mrmw8hn9hb	3	t	1
cmsrg1jtx00v214mrom309lw3	cmsrg1jtx00uz14mrmw8hn9hb	34	f	2
cmsrg1jty00v414mrdfelo6p0	cmsrg1jtx00v314mrrslu810a	Gros	f	0
cmsrg1jty00v514mrvtbbbpnw	cmsrg1jtx00v314mrrslu810a	Petit	t	1
cmsrg1jty00v614mrgfjx6ob3	cmsrg1jtx00v314mrrslu810a	Long	f	2
cmsrg1jty00v814mry681v1gm	cmsrg1jty00v714mr3vlvu583	Chat	f	0
cmsrg1jty00v914mrynyv6tht	cmsrg1jty00v714mr3vlvu583	Dort	t	1
cmsrg1jty00va14mrm55r4n7o	cmsrg1jty00v714mr3vlvu583	Le	f	2
cmsrg1jty00vc14mrfygq3aat	cmsrg1jty00vb14mr9gacu8lz	إلى السوق	f	0
cmsrg1jty00vd14mrv20suji9	cmsrg1jty00vb14mr9gacu8lz	إلى المدرسة	t	1
cmsrg1jty00ve14mregqa7rt3	cmsrg1jty00vb14mr9gacu8lz	إلى البيت	f	2
cmsrg1jty00vg14mrtfgbheb5	cmsrg1jty00vf14mrhi60nofq	١٢	f	0
cmsrg1jty00vh14mr1st244f7	cmsrg1jty00vf14mrhi60nofq	١٣	t	1
cmsrg1jty00vi14mrqy7kbcjx	cmsrg1jty00vf14mrhi60nofq	١٤	f	2
cmsrg1jty00vk14mra0lj54xm	cmsrg1jty00vj14mr8d1j066r	3	t	0
cmsrg1jty00vl14mrgxc4nb7i	cmsrg1jty00vj14mr8d1j066r	4	f	1
cmsrg1jty00vm14mrmyd6sm44	cmsrg1jty00vj14mr8d1j066r	5	f	2
cmsrg1jty00vo14mrhlpqp2c9	cmsrg1jty00vn14mrfm2pz89j	Mars	f	0
cmsrg1jty00vp14mrlbc7u177	cmsrg1jty00vn14mrfm2pz89j	Février	t	1
cmsrg1jty00vq14mrruhhi3sp	cmsrg1jty00vn14mrfm2pz89j	Décembre	f	2
cmsrg1jty00vs14mry46d3gva	cmsrg1jty00vr14mriadhy6v7	9 - 15 - 21	t	0
cmsrg1jty00vt14mrqs9odvje	cmsrg1jty00vr14mriadhy6v7	21 - 15 - 9	f	1
cmsrg1jty00vu14mrnocomjbd	cmsrg1jty00vr14mriadhy6v7	9 - 21 - 15	f	2
cmsrg1jty00vw14mrhwz4m4x5	cmsrg1jty00vv14mr1spkt78q	10 DH	f	0
cmsrg1jty00vx14mrv61hchbf	cmsrg1jty00vv14mr1spkt78q	16 DH	t	1
cmsrg1jty00vy14mropdlvxa3	cmsrg1jty00vv14mr1spkt78q	18 DH	f	2
\.


--
-- Data for Name: user_schools; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.user_schools (id, "userId", "schoolId", role, "createdAt", "updatedAt") FROM stdin;
cmsoz3zcl00gvkwwuumq8jeqm	cmsoz3zck00gtkwwuwo3gu1h8	cms9amf4v00028dv2ukwnqwnv	teacher	2026-08-11 18:07:56.085	2026-08-11 18:08:17.072
cmshi6r1g0006kwhyod6g2f9e	cmshi6r190004kwhymjfpie0w	cms9amf4v00028dv2ukwnqwnv	admin	2026-08-06 12:39:48.58	2026-08-13 16:10:45.845
cms9amfeg00088dv2dqqpxpuy	cms9amfdt00068dv2h8tg7x08	cms9amf4v00028dv2ukwnqwnv	admin	2026-07-31 18:45:53.656	2026-08-06 12:04:51.21
cmshi6r1n0008kwhy8faghwq9	cmshi6r190004kwhymjfpie0w	cmshi6qya0002kwhyjp1yh4zn	admin	2026-08-06 12:39:48.588	2026-08-13 16:10:45.853
\.


--
-- PostgreSQL database dump complete
--

\unrestrict 0b4JyX8e1qq181BLBLRvtDlIVfSecm8jwVa3oekWM8GQBfBUDEzzq5QxgeM9n0q

