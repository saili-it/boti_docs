# Boti — Métier / Domain Decisions

> Living document. Captures business rules, actors, lifecycles, and decisions per module,
> agreed during discussion before coding. Derived from the live platform exploration
> (see `platform_resume_and_clone_guide.md`) + product owner's input.

---

## 0. Strategy & priorities (DECIDED)

- **Product positioning:** *All-in-one* school management. No single hero feature —
  **the moat is integration** between modules (an inscription cascades into account creation,
  billing schedule, transport eligibility; an absence flows into SMS + parent app, etc.).
- **Build implication:** foundation must be rock-solid (every module references it); build
  vertically module-by-module but define shared contracts (core models) up front.

### Build order (DECIDED)
| Tier | Modules |
|---|---|
| **P0** | 1. Foundation (Établissement/Sites/Niveaux/Classes/Périodes/Année scolaire) · 2. People (Élèves/Familles/Collaborateurs/Rôles & permissions) · 3. Inscriptions (CRM→demande→inscription) · 4. Communication (messages, annonces, devoirs, validation queue) |
| **P1** | 5. Scolarité (absences, évaluations & notes, bulletins) · 6. Finance (encaissements, grille tarifaire, dépenses, recouvrement) |
| **P2** | 7. Suivi & rapports · 8. Transport |
| **P3** | Wallet · Boutique · Infirmerie · RC · Objets perdus · Tâches internes · Helpdesk |

---

## Module 1 — Foundation (structure)  ✅ DECIDED

**Observed routes:** `etablissements` (Établissements / Sites / Comptes bancaires),
`niveaux` (26), `classes`, `classe_groupes`, `periodes` (Cycle/Période), `salles`, `holidays`,
`classes/generate`, `niveaux/planification`.

**Observed facts:**
- Multi-tenant: `/p/{school}/`. Tenant (groupe scolaire) → établissements → sites/bâtiments.
- Cycles: Préscolaire, Primaire, Collège, Lycée.
- Levels (26): Petite/Moyenne/Grande section, CP, CE1, CE2, CM1, CM2, CE6, 1AC, 2AC, 3AC, TCS-F, 1B-MAT, 1B-EXP-F, 2B-SP-F …
- Classes shown as color-coded sections (e.g. "CP BLUE", "CE1 SILVER").

### Decisions

**Hierarchy (A):** `Groupe scolaire → Établissement → Site → Classe`.
- Établissement = one physical school; Site = its building(s); an établissement **can span
  multiple locations**.
- "Dynamic" = **flexible count, site optional**: a school may have 1 implicit site or many.
  A class belongs to a site when sites are used. → `site_id` nullable on class/student/staff.

**Class section / color (B):** Color ("BLUE/RED") is just a **parallel-section label**
(Section A / Section B). → NOT an entity. A `classe` = (niveau + section label + année scolaire).

**Année scolaire (C):** Scopes **everything** (classes, inscriptions, grades, fees).
- **Two years can run at once.** Default context = **current year**; only **inscriptions** and
  **planification** can explicitly target **next year**. (No global per-module year switch.)
- New year → classes **recreated**, but a class label can be **reused** ("CP RED" → "CP RED").
- **Promotion** is bulk (CP→CE1) for students who pass, then **re-split** into sections.

**⭐ Inscription vs Affectation (CRITICAL — C):** Two separate steps, separated in time.
1. **Inscription / enrollment** happens at the **NIVEAU** level ("enrolled in CP for 2026/27"),
   can occur anytime incl. mid-year.
2. **Affectation** (which section, e.g. "CP RED") is a **separate, later action**, done at
   year-end/start when classes are formed.
   → A student can be **enrolled in a niveau with `classe_id = NULL`** — this is a valid state,
   not an error. Bulk "generate classes" distributes enrolled students into sections.

**Périodes (D):** **Dynamic / configurable** — semester OR trimester, set per school (and
potentially per cycle). Grades & bulletins hang off périodes.

**Niveaux & cycles (E):** **Fixed** — ship the Moroccan/Massar standard set as a template;
schools do not define their own from scratch.

### Schema implications
- `annee_scolaire` (is_current flag; two can be "open"). Most tables carry `annee_scolaire_id`.
- `etablissement` ─< `site` (site optional). `site_id` nullable on classe/eleve/collaborateur.
- `niveau` (seeded template: cycle, label FR/AR/Massar, order) — reference data.
- `classe` = niveau_id + section_label + annee_scolaire_id + site_id(nullable) + salle_id.
- `inscription` = eleve_id + niveau_id + annee_scolaire_id + état (classe_id NULLABLE).
- `periode` = annee_scolaire_id + cycle + type(semestre|trimestre) + order.
- `classe_groupe`, `salle`, `holiday` as supporting config.

**Open / revisit later:**
- Exact promotion rules (who decides "success"? tied to grades/bulletin?) → revisit in Scolarité.
- Re-inscription flow (carry-over vs fresh) → revisit in Inscriptions module.

---

## Code packages — `@boti/*` mapping (DECIDED, refactored 2026-06-23)

> How the domain above maps onto npm-workspace packages under `packages/`. The Prisma
> schema stays **centralised in `@boti/core`** (`packages/core/prisma/schema/*.prisma`) —
> only application code (routes/services/schemas) is split per package. Each metier package
> depends only on `@boti/core`.

| Package | Owns (code) | Notes |
|---|---|---|
| `@boti/core` | DB (Prisma client), config, errors, auth/JWT, RBAC, **scope helpers** (`activeSchoolId`, `userContext`) | Foundation; every package references it. Holds the full Prisma schema. |
| `@boti/auth` | users, roles, memberships | Identity & RBAC. |
| `@boti/structure` | groups, schools, sites, **levels**, academic years | The org/calendar skeleton. `level` kept here as **reference data**. |
| `@boti/schooling` | **classes** → (future) enrollment, attendance, evaluation, grades | Operational academic graph; anchored on `Class`. |
| `@boti/hr` | **employees** → (future) contracts, payroll | Staff records (HR domain). |

### Decisions
- **Employee → `@boti/hr` (not `structure`):** an employee is an HR record (a *person*), not
  part of the org tree (*places*). The only coupling is `Employee.schoolId → School`, an FK,
  not a code dependency.
- **Class → `@boti/schooling` (not `structure`):** `Class` is the hub of the academic graph
  (enrollment/attendance/evaluation all hang off it). Seeded the module now so future
  scolarité work lands here.
- **Level stays in `structure` as reference data:** global, near-static, unscoped catalog
  (the Massar level ladder). Different lifecycle from `Class`; do **not** force them together.
  → When `Subject` work begins, promote `Level` + `Subject` into a `@boti/reference` package.
- **`AcademicYear` stays in `structure`:** calendar scaffolding (like `Site`); `schooling`
  imports it. Same pattern as importing `Level` and the `core` scope helpers.
- **Scope helpers centralised in `@boti/core`:** `activeSchoolId` / `userContext` previously
  duplicated in 4 places (structure, hr, and inline in two auth routes) → single source of truth.

**Open / revisit later:**
- `@boti/reference` package for `Level` + `Subject` — create when subject CRUD is built.

---
*(modules 2–8 to follow as we discuss them)*
