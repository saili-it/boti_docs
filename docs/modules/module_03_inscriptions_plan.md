# Module 3 — Inscriptions (PLAN, not yet built)

> The NEW-student enrollment flow described by the product owner:
> **préinscription (optional) → inscription → EN ATTENTE DE VALIDATION → validate →
> becomes student → decide the class.**
>
> Scope: **NEW students only.** Existing students re-enrolling = **réinscription**,
> a SEPARATE workflow handled later. So "inscription" here always creates a new élève.
>
> Décisions (locked): préinscription is OPTIONAL; inscription is the core; applicant
> data is MINIMAL; **the Student row is created only ON VALIDATION**; a pending
> inscription can be **validated / rejected / edited**; **affectation is allowed only
> AFTER validation**.

---

## 1. The target workflow

```
        (optional front door)
   PRÉINSCRIPTION  ──accept──┐
   status: pending           │
                             ▼
                       INSCRIPTION  ◀── can also start HERE directly (no préinscription)
                       holds applicant data + niveau + année
                       status: PENDING_VALIDATION
                             │
                  ┌──────────┼───────────┐
                  │ reject   │ edit       │ validate
                  ▼          ▼            ▼
              REJECTED   (still pending)  VALIDATED
                                          → creates Student (élève) + Enrollment(classId=NULL)
                                              │
                                              ▼
                                  DECIDE THE CLASS (affectation)
                                  single OR bulk class-generation
                                  ── allowed ONLY now (post-validation) ──
```

Key gate: an inscription is **not** a student on creation. It waits **en attente de
validation**. Only when an admin **validates** does the real `Student` (+ niveau-level
`Enrollment`) come into existence.

---

## 2. Why a new `Inscription` entity (not just Enrollment)

The existing `Enrollment.studentId` is **required** — but while an inscription is pending,
**there is no Student yet** (decision: "created on validation"). So the pending applicant
data needs its own home. → New `Inscription` model holds the person *before* they're a
student; validation produces the Student + Enrollment.

| Piece | State |
|---|---|
| `Preinscription` (optional) | NEW — optional front door (already drafted in §3) |
| **`Inscription`** | **NEW — the application + validation gate; holds applicant data** |
| `Student` | exists — **created on validation**, not before |
| `Enrollment` (niveau, classId nullable) | exists — created on validation |
| Affectation (single + bulk generation) | exists — **unchanged**, but gated to validated only |

---

## 3. Data model

### NEW: `Inscription` (the validation gate; new students)
```
Inscription
  id
  schoolId             (scoped to établissement)
  academicYearId
  levelId              (desired/target niveau)
  # minimal applicant data (becomes the Student on validation):
  firstName, lastName
  dateOfBirth?         (optional — minimal data, completed later)
  gender?, masarCode?
  contactName?, contactPhone?, contactEmail?
  notes?
  status               ENUM: 'pending_validation' | 'validated' | 'rejected'
  preinscriptionId?    (nullable — set if it came from a préinscription)
  studentId?           (nullable — set ON validation, links the created Student)
  enrollmentId?        (nullable — set ON validation, links the created Enrollment)
  createdAt, updatedAt
```

### NEW: `Preinscription` (optional applications) — unchanged from prior draft
```
Preinscription
  id, schoolId, academicYearId, levelId?
  firstName, lastName, contactName, contactPhone, contactEmail
  status  ENUM: 'pending' | 'accepted' | 'rejected' | 'converted'
  inscriptionId?  (set when accepted → an Inscription is created)
  notes?, createdAt, updatedAt
```

### Unchanged: `Student`, `Enrollment`
No schema change to these. (Possible: make `Student.dateOfBirth` optional to honour
"minimal data" — open Q2.)

---

## 4. Lifecycle endpoints

**Préinscriptions** (`/api/preinscriptions`) — perm `preinscription:*`:
- CRUD; `PUT /:id/accept` (→ creates an Inscription, status pending_validation;
  marks préinscription `converted`); `PUT /:id/reject`.

**Inscriptions** (`/api/inscriptions`) — perm `enrollment:*` (or new `inscription:*`, Q4):
- `GET /` (filter by status/année/niveau), `GET /:id`
- `POST /` create a NEW inscription (status = pending_validation) — direct entry point
- `PUT /:id` **edit** while pending (correct/complete data)
- `PUT /:id/validate` → **transaction**: create Student + Enrollment(classId=NULL),
  set status=validated, link studentId/enrollmentId
- `PUT /:id/reject` → status=rejected
- `DELETE /:id`

**Affectation** — unchanged endpoints, but **guarded**: `/enrollments/:id/affect` and
`/class-generation` only ever see enrollments that exist, and enrollments exist only
for validated inscriptions → the "only after validation" rule holds automatically.

---

## 5. Validation transaction (the heart)

```
PUT /inscriptions/:id/validate
  precondition: status == 'pending_validation'
  in one tx:
    1. create Student { firstName, lastName, dateOfBirth?, gender?, masarCode?, schoolId }
    2. create Enrollment { studentId, levelId, academicYearId, classId: NULL, status:'active' }
    3. update Inscription { status:'validated', studentId, enrollmentId }
  → from here, normal affectation applies (single or class-generation)
```

Rejecting or editing never touches Student/Enrollment.

---

## 6. Frontend

- **Préinscriptions page** (optional pipeline) — accept/reject; accept spawns an inscription.
- **Inscriptions page** (rework) — this becomes the **validation queue**:
  - list filtered by status (default: *pending_validation*).
  - row actions: **Validate**, **Reject**, **Edit** (dialog to fix/complete data).
  - "New inscription" dialog = minimal new-child form (NOT existing-student — that's
    réinscription, later).
  - validated rows flow to affectation.
- **Students page** — now shows only real (validated) élèves; no longer the entry point.
- **Class generation** — unchanged ("decide the class").
- Nav order mirrors flow: Préinscriptions → Inscriptions → Students → Class generation.

---

## 7. Open questions

1. **Préinscription `levelId` required?** (lean: optional.)
2. **`Student.dateOfBirth` optional?** to honour minimal data at validation. (lean: yes.)
3. **Rejected inscriptions:** keep for audit (status=rejected) or allow delete? (lean: keep.)
4. **RBAC:** new `inscription:*` + `preinscription:*` perms, or reuse `enrollment:*`?
   (lean: add `preinscription:*`; use `enrollment:*` for inscriptions to avoid sprawl.)

---

## 8. Build order (once approved)

1. Add `Inscription` (+ optional `Preinscription`) models + migration; maybe
   `Student.dateOfBirth` optional (Q2).
2. RBAC: add `preinscription:*` (and `inscription:*` if chosen).
3. Backend: inscription CRUD + edit + **validate (tx)** + reject; préinscription
   accept/reject.
4. Frontend: Inscriptions validation queue (validate/reject/edit + new-child form);
   préinscriptions page; nav.
5. Verify: migration applies, app boots, smoke-test pending→validate→student+enrollment
   →affect, vite build.

### Note on what's already built
The current `/api/enrollments` + Inscriptions UI created earlier assume a Student
already exists (no validation gate). That UI will be **reworked** into the validation
queue; the Student/Enrollment/affectation/class-generation backend stays and becomes
the post-validation half of this flow.
```
