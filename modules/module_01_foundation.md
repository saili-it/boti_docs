# Module 1 — Foundation (Structure)

> **Status:** ✅ DECIDED
> **Tier:** P0 (must-have — every other module references this)
> Domain decisions agreed with product owner. Source: live platform exploration
> (`../platform_resume_and_clone_guide.md`) + discussion.

---

## 1. Purpose

The structural skeleton of the platform. Defines the school's organizational hierarchy,
the academic calendar, and the level/class structure that every operational module
(people, inscriptions, communication, scolarité, finance…) hangs off.

---

## 2. Observed routes

| Route | Purpose |
|---|---|
| `admin/etablissements` | Établissements / Sites / Comptes bancaires (tabs) |
| `admin/niveaux` | Levels (26 seeded) |
| `admin/niveaux/planification` | Enrollment objectives per level (next-year planning) |
| `admin/classes` | Classes (sections) |
| `admin/classes/generate` | Bulk class generation / student distribution |
| `admin/classe_groupes` | Class groups |
| `admin/periodes` | Periods (Cycle / Période) |
| `admin/salles` | Rooms |
| `admin/holidays` | Holidays / vacation days |

---

## 3. Decisions (the métier)

### A. Hierarchy — dynamic, site optional
```
Groupe scolaire (tenant)
  └─ Établissement        = one physical school (CAN span multiple locations)
       └─ Site / Bâtiment = building(s)  ← OPTIONAL (1 implicit by default, many possible)
            └─ Classe
```
- "Dynamic" = **flexible count, sites optional**. A small school may have a single implicit
  site; a group may have many.
- When sites are used, a class belongs to a site.
- → `site_id` is **nullable** on `classe`, `eleve`, `collaborateur`.

### B. Class section / "color" — a label, not an entity
- "CP BLUE", "CP RED" = **parallel sections** of the same niveau (like Section A / Section B).
- Color/section is a **field on the class**, not its own table.
- A class = **niveau + section label + année scolaire** (+ optional site/salle).

### C. Année scolaire — scopes everything
- Every operational entity (classes, inscriptions, grades, fees) is scoped to **one année scolaire**.
- **Two years can be open at once.**
  - Default working context = **current year**.
  - Only **Inscriptions** and **Planification** can explicitly target the **next year**.
  - (No global per-module year switcher.)
- New year → classes are **recreated**, but a class **label can be reused** ("CP RED" → "CP RED").
- **Promotion** is a **bulk** operation (e.g. CP → CE1) for students who pass, after which they are
  **re-split** into sections.

### ⭐ C-critical. Inscription vs Affectation — TWO separate steps
This is the most important rule in the foundation.
1. **Inscription (enrollment)** happens at the **NIVEAU** level
   — e.g. "enrolled in CP for 2026/2027". Can occur **anytime, including mid-year**.
2. **Affectation** (which section, e.g. "CP RED") is a **separate, later action**
   — typically done at year-end/start when classes are formed.

**Consequence:** a student can be **enrolled in a niveau with `classe_id = NULL`**.
This is a **valid state**, not an error. The bulk "generate classes" step distributes
niveau-enrolled students into sections.

Lifecycle:
```
Prospect (CRM)
  → Inscription in a NIVEAU (année)           [classe_id = NULL]
    → Affectation into a section (CP RED)      [classe_id set]
      → (year end) Promotion to next niveau    [classe_id = NULL again]
        → re-split into sections …
```

### D. Périodes — dynamic / configurable
- Configurable as **semester OR trimester**, set per school (and potentially per cycle).
- Grades and bulletins hang off périodes.

### E. Niveaux & cycles — fixed (seeded template)
- Ship the **Moroccan / Massar standard** set of cycles & levels as reference data.
- Schools do **not** define their own from scratch.
- Cycles: Préscolaire, Primaire, Collège, Lycée.
- Levels (26): Petite/Moyenne/Grande section, CP, CE1, CE2, CM1, CM2, CE6,
  1AC, 2AC, 3AC, TCS-F, 1B-MAT, 1B-EXP-F, 2B-SP-F, …

---

## 4. Schema implications (draft)

```
annee_scolaire
  id, label ("2026/2027"), date_debut, date_fin, is_current (bool)
  -- two rows may be "open"/active simultaneously

etablissement
  id, titre, n_autorisation, ville, ...

site                       -- OPTIONAL layer
  id, etablissement_id, titre, adresse

niveau                     -- SEEDED reference data (Massar template)
  id, cycle, label_fr, label_ar, label_massar, ordre

periode                    -- DYNAMIC
  id, annee_scolaire_id, cycle (nullable), type ENUM(semestre|trimestre), label, ordre

salle
  id, site_id (nullable), titre, capacite

classe
  id, niveau_id, section_label ("RED"/"A"), annee_scolaire_id,
  site_id (nullable), salle_id (nullable), titre_affiche ("CP RED")

classe_groupe
  id, titre, ... (groups across/within classes)

holiday
  id, annee_scolaire_id, titre, date_debut, date_fin
```

Cross-cutting:
- Most operational tables carry `annee_scolaire_id`.
- `site_id` nullable wherever sites apply (classe, eleve, collaborateur).
- `inscription` (defined in Module 3) attaches student at **niveau** level;
  `classe_id` is **nullable** until affectation.

---

## 5. Workflows

### 5.1 Initial setup (onboarding a new school) — one-time
```
1. Create Groupe scolaire (tenant)            → /p/{school} provisioned
2. Create Établissement(s)                    → titre, n° autorisation, ville
3. Add Site(s)/Bâtiment(s)        [optional]  → skip = 1 implicit site
4. Open the première Année scolaire           → label, dates, is_current = true
5. Confirm Cycles & Niveaux (seeded template) → adjust which apply to this school
6. Configure Périodes per cycle               → choose semestre | trimestre, set order
7. Declare Salles                 [optional]
8. Declare Holidays / vacation calendar
   ──→ school is ready to receive people (Module 2) & inscriptions (Module 3)
```
Actors: **Admin / Direction**. Classes are NOT created yet — they come from the
inscription → generation flow below.

### 5.2 Class formation (turning enrolled students into sections)
> This is the operational heart of the foundation — where *inscription* becomes *affectation*.
```
Precondition: students are inscribed at a NIVEAU for an année (classe_id = NULL).

1. Admin opens "Génération des classes" for a niveau + année
2. System lists all students enrolled in that niveau with no class
3. Admin defines the sections (e.g. CP RED, CP BLUE) — reuse last year's labels if desired
4. Distribute students into sections
      - manually, or
      - balanced auto-split (count / criteria — algorithm TBD)
5. Confirm → each student's inscription gets classe_id set  (= affectation done)
6. Assign salle + (later) enseignant per class                → Module 2 / Scolarité
```
Actors: **Admin / Direction**. Output: students moved from "enrolled-only" → "assigned".

### 5.3 Mid-year inscription (a student arrives during the year)
```
1. Inscription created at NIVEAU level for the CURRENT année   [classe_id = NULL]
2. Admin immediately affects the student to an existing section of that niveau
   (single affectation, no bulk generation needed)
3. classe_id set → student active in a class
```
Note: the two-step model still holds; step 2 just happens right after step 1.

### 5.4 Year-end transition (the big annual workflow)
> Where "two years open at once", promotion, and re-split all converge.
```
DURING current year (parallel):
  A. Open NEXT année scolaire (is_current stays on current; next = open, not current)
  B. Planification: set enrollment objectives per niveau (niveaux/planification)
  C. Inscriptions/réinscriptions for next year start arriving  [target = next année]

AT year end:
  1. Results finalized (success/fail per student)              ← from Scolarité
  2. PROMOTION (bulk): passing students → next niveau for next année
       - CP students → enrolled in CE1 (next année)            [classe_id = NULL]
       - non-passing → repeat same niveau                      [classe_id = NULL]
  3. Generate classes for next année (= run 5.2 per niveau)
       - re-split promoted cohort into sections (labels reusable)
  4. Switch is_current → next année becomes current
       - the just-ended année is archived / read-only
```
Actors: **Admin / Direction**; promotion decision depends on **Scolarité** (results).

### 5.5 State machine — a student within the foundation
```
   (CRM prospect)
        │ inscription (niveau + année)
        ▼
  ENROLLED ─────────────► ASSIGNED ──────────► (year end: promotion)
  classe_id = NULL        classe_id = set            │
        ▲                       │                    │ passes → next niveau (ENROLLED)
        └───────────────────────┴────────────────────┘ fails → same niveau (ENROLLED)
                          (re-split each year)
```

---

## 7. Open / to revisit in later modules

- **Promotion rules** — who decides "success"? Tied to grades/bulletin thresholds? → **Scolarité**.
- **Re-inscription flow** — carry-over vs fresh enrollment for returning students. → **Inscriptions**.
- **Affectation rules** — manual, balanced auto-split, by criteria? → revisit when building class generation.

---

## 8. Status

- [x] Hierarchy
- [x] Section/color semantics
- [x] Année scolaire & two-years-open
- [x] Inscription vs Affectation distinction
- [x] Périodes configurability
- [x] Niveaux/cycles fixed template
- [ ] Promotion rules (deferred → Scolarité)
- [ ] Affectation algorithm (deferred → class generation)
