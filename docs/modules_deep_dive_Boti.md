# Boti School – Deep Dive: Métier & Workflow per Module

> For each module: **What it's for** (business purpose), **Who uses it**, **The workflow** (how work actually flows), and **How it connects** to other modules.

---

## 0. The two foundations (read this first)

Two ideas sit under every module. If they're clear, the rest makes sense.

**A. The structure spine — School → Year → Class → Enrolled student**
A student is never just "in a class." They are *enrolled into a class for one academic year (promotion)*. Next year = new enrollment. Every record (absence, grade, invoice, transport) hangs off that **year-specific enrollment**, not the student. This is why the system always speaks in "promotion 2025/2026."

**B. The parent↔staff loop**
Parents live on a **mobile app**; staff live in this **web portal**. Parents send messages/requests and consume content (homework, photos, alerts). Staff produce that content and answer parents. Most of the system is this loop, surfaced as **work queues** on the dashboard.

---

## 1. Tableau de bord (Dashboard)

**What it's for:** The control tower. It does not store data of its own — it **surfaces everything that needs a human's attention**, pulled from every other module.

**Who uses it:** Direction and secretariat, first thing every morning.

**The métier:** A school generates a constant stream of pending work — unanswered parents, content to approve, students at risk, data gaps. The dashboard turns that invisible backlog into **visible queues with counters**, so nothing is forgotten.

**The workflow (daily ritual):**
1. Staff opens the dashboard.
2. Each tab shows a count: *Messages non répondus (5)*, *Évaluations du mois (19)*, *Avertissement des absences (37)*…
3. Staff works top to bottom, clearing each queue (reply, validate, process, contact parent).
4. As items are handled, counters drop. An empty dashboard = a school under control.

**Three types of widget:**
- **User-fed queues** — filled by parents/teachers (messages, demandes, devoirs à valider).
- **Auto-detected alerts** — filled by *background jobs*, not people (Massar gaps, absence warnings, birthdays).
- **Monitoring lists** — just visibility, nothing to clear (absences/discipline/évaluations du mois).

**Connects to:** Everything. It's a read-only window over Communication, Scolarité, Inscriptions, etc.

---

## 2. Communication

**What it's for:** Run the entire parent↔school relationship and push pedagogical content to families. This is the **heart of the product** — it's why parents open the app.

**Who uses it:** Secretariat & teachers (produce/respond); parents (consume/initiate on mobile).

**The métier:** Schools must keep parents informed and reachable, and prove it (attestations, notices, homework, photos). Boti centralizes all of that into one channel instead of paper, WhatsApp, and phone calls.

**Sub-areas and their workflows:**

**2.1 Chats (messages parent–école)**
- Parent opens app → picks their child → sends a message.
- System creates/updates a *ChatThread*, marks it **non répondu**.
- It appears on the dashboard queue with parent, student, class, excerpt, time.
- Staff opens the thread, replies → status becomes **répondu/clos** → leaves the queue → parent notified.
- *This is the core loop in its purest form.*

**2.2 Demandes (requests — e.g. attestation de scolarité)**
- A request often *arrives as* a chat message, but it has its own life: **non traitée → en cours → traitée**.
- It sits in "Demandes non traitées" until the secretariat produces the document / books the meeting and marks it done.
- Key distinction: a *message* is a conversation; a *demande* is a tracked task with a deliverable.

**2.3 Validation content (devoirs, ressources, albums)**
- A **teacher** creates a homework / resource / photo album.
- It enters **en attente de validation** (pending).
- It appears in the dashboard's "à valider" queue.
- An **admin reviews** → Validate (publishes to parents on mobile) or Reject (back to teacher).
- *Same pattern for all three — one workflow reused.*

**2.4 Notes internes (internal bulletin)**
- Direction posts an internal memo (e.g. "CE6 – Programme Examen Blanc n°1").
- Visible to **staff only** (not parents) on the dashboard with a "Lire plus" link.
- Pure broadcast — no reply loop.

**Connects to:** Scolarité (every message is *about a student/class*), Dashboard (feeds its queues), Inscriptions (attestation requests).

---

## 3. Scolarité

**What it's for:** The academic backbone — manage the student's whole school life: who they are, what class they're in, who teaches them, their attendance, behavior, and results.

**Who uses it:** Secretariat (records), teachers (attendance, grades), direction (oversight).

**The métier:** This is the **substrate** the rest of the system stands on. Without students, classes, and enrollments, there's nothing to message about, bill, or report on. It's less "exciting" than Communication but everything depends on it.

**Sub-areas and their workflows:**

**3.1 Élèves (student records)** — the permanent identity file: name, DOB, code Massar, photo, parents, history. Created once, lives across years.

**3.2 Classes / niveaux / groupes** — the year's structure. Each class belongs to a promotion, has a level, a capacity, a homeroom teacher, and a roster of enrolled students.

**3.3 Enseignants & Encadrants** — teachers (assigned to classes/subjects) and non-teaching staff (surveillance, admin). They're also *users* with logins and roles.

**3.4 Familles / Parents** — the parent accounts, linked to one or more students. This link is what makes the mobile app and chat work.

**3.5 Matières & Emploi du temps** — subjects (with coefficients) and the weekly timetable (class × subject × teacher × time × room).

**3.6 Absences & discipline**
- Teacher opens a class for a date/session → marks each student present/absent/retard/justifié.
- Discipline incidents logged per student.
- This daily data **feeds the absence-warning detection job** and the monthly dashboard tabs.

**3.7 Évaluations & notes (+ évaluations à valider)**
- Teacher creates an evaluation (exam/quiz) for a class+subject → enters grades.
- Grades may go to **"à valider"** → direction reviews → validates/locks (no more edits) or sends back.
- Locked grades feed report cards (bulletins) and result statistics.

**3.8 Compétences & Grille d'apprentissage** — competency-based assessment (non acquis / en cours / acquis) against a defined learning grid, alongside numeric grades. Used especially for younger levels.

**3.9 Jeux éducatifs / Quiz** — interactive quizzes assigned to classes; results tracked.

**3.10 Tâches internes** — internal to-do items assigned to staff, surfaced in the dashboard's "Dernières tâches."

**Connects to:** Inscriptions feeds it (new students). Finance bills its enrolled students. Communication is always *about* its students/classes. Reports aggregate its data.

---

## 4. Suivi et rapports

**What it's for:** Turn all the operational data into **decision-making information** for direction and inspection authorities.

**Who uses it:** Direction, and for official reporting (e.g. ministry/inspection).

**The métier:** Day-to-day modules *capture* data; this module *analyzes* it. It answers questions like: which classes have the most absences? what are the average results by subject? how many unpaid invoices? It's read-only — it creates nothing, it summarizes everything.

**The workflow:**
1. User picks a report type (attendance, results, discipline, finance).
2. Applies filters (class, level, subject, teacher, period).
3. System aggregates the underlying records and displays charts/tables.
4. Export to PDF/Excel for meetings or inspection.
5. (Optionally) save the filter set as a favorite report.

**Connects to:** Pulls from Scolarité (absences, grades, discipline), Finance (payments), Inscriptions (conversion rates). Produces nothing new — it's a lens.

---

## 5. Suivi des inscriptions

**What it's for:** The **intake funnel** — manage applications for new students, from first contact to a fully enrolled child.

**Who uses it:** Secretariat / admissions office.

**The métier:** Before a child is a "student," they're an *applicant*. This module manages that pipeline so the school can track demand, chase missing documents, decide admissions, and convert accepted applicants into real enrollments for a given year.

**The workflow (the funnel):**
1. **Application received** (web form, import, or front desk) → status **en attente**.
2. **Document check** — collect required papers, verify completeness, capture/plan the Massar code.
3. **Decision** — accepted / refused / en cours.
4. **Allocation** — assign accepted applicant to a **promotion + class**.
5. **Conversion** — create the real *Élève* + *enrollment* → the child now flows into Scolarité (absences, grades) and Finance (invoices).

**Connects to:** *Feeds* Scolarité (creates students) and Finance (registration fees). Reports track conversion rates. Note the Massar link — incomplete codes here surface later as the dashboard's "élèves sans code Massar."

---

## 6. Transport

**What it's for:** Manage school bus services — routes, who rides them, and the staff who run them.

**Who uses it:** Transport coordinator / staff.

**The métier:** Schools that offer transport must know which child boards which bus at which stop, keep capacity in check, and (often) bill for it. It's a logistics layer attached to enrolled students.

**The workflow:**
1. **Configure lines** — define each route: trajectory, stops, schedule, driver, capacity.
2. **Assign students** — subscribe a student to a line + stop for the year.
3. **(Optional) track** — transport attendance / incidents; print lists for drivers.
4. **Billing** — transport fees flow into the finance module.

**Connects to:** Scolarité (assigns its students), Finance (transport fees become invoices), Reports (transport presence). Driven by the same school+year scoping.

---

## 7. Gestion financière

**What it's for:** Handle the money — define fees, invoice families, record payments, chase unpaid balances.

**Who uses it:** Accountant / finance staff, direction.

**The métier:** A private school's viability depends on collecting tuition and service fees. This module turns enrolled students into a billing relationship and tracks every dirham in and out.

**The workflow (recurring billing cycle):**
1. **Define tariffs** — fee structure by level and service (scolarité, transport, cantine, activités).
2. **Generate invoices** — periodically (e.g. monthly/term) for each enrolled student/family.
3. **Record payments** — cash, cheque, virement, online; partial or full.
4. **Track unpaid (impayés)** — flag overdue invoices, send reminders.
5. **Report** — revenue per period / service / level.

**Connects to:** Scolarité & Inscriptions (who to bill), Transport (transport fees), Reports (financial indicators). Each invoice is scoped to student + promotion.

---

## 8. Autres modules

**What it's for:** Everything that isn't core academics, comms, transport, or finance — the "extra services" a school may run.

**Who uses it:** Varies per sub-service (canteen staff, club organizers, front desk).

**The métier:** Schools offer side services that still need tracking. Boti groups them here so the core stays clean while still covering real operational needs.

**Sub-areas:**
- **Objets perdus (lost & found)** — *confirmed* via dashboard tab: log found items, track until claimed/returned.
- **Cantine / restauration** — meal subscriptions, attendance, billing.
- **Activités parascolaires / clubs** — enrollment in extracurriculars.
- **Stock / matériel, bibliothèque** — inventory / library lending.

Each is essentially its own small CRUD + (sometimes) billing, following the same school+year scoping.

**Connects to:** Finance (canteen/activity fees), Scolarité (about students).

---

## 9. Paramétrage (Settings)

**What it's for:** Define the **rules and structure** that every other module obeys. It's set up rarely but governs everything.

**Who uses it:** Direction / system admin — usually at year start, then occasionally.

**The métier:** Every school is configured differently (its grading scale, its roles, its periods, its branding). This module captures those choices once so the rest of the system behaves correctly for *this* institution.

**Sub-areas:**
- **Établissement / groupe scolaire** — identity, contacts, logo.
- **Années scolaires / périodes** — create the promotions and terms that scope all data. *This is the master switch — creating the year is what kicks off the whole annual cycle.*
- **Utilisateurs & rôles** — who can log in and what they can do (Admin, Direction, Teacher, Encadrant, Parent, Accountant).
- **Matières / coefficients / barèmes** — grading rules.
- **Modèles de communication** — SMS/email/push templates.
- **Intégrations** — payment gateways, external services.

**Connects to:** Defines the foundations everything else depends on — especially the **academic year** and **roles** that scope and gate every other module.

---

## 10. User / HR menu (top-right)

**What it's for:** The logged-in person's own account and time tracking.

**The métier:** Two jobs — manage *my* profile, and clock *my* working time (HR for staff).

**Workflow:**
- **Mon Profil** — view/edit own info, change password/language.
- **Mon Scan** — staff scans a badge/QR → system logs an IN/OUT *pointage* entry with timestamp.
- **Pointage** — staff reviews their own clock-in history; direction uses the aggregate for HR (hours, lateness).
- **Se déconnecter** — end session.

**Connects to:** HR/Personnel records; independent of the academic flow.

---

## The whole picture

```
        PARAMÉTRAGE  (defines: school, year, roles, scales)
                │  sets the rules for everything
                ▼
   SUIVI DES INSCRIPTIONS  → creates → SCOLARITÉ (students, classes, enrollment)
                                            │
        ┌──────────────┬────────────────────┼───────────────┬──────────────┐
        ▼              ▼                     ▼               ▼              ▼
   COMMUNICATION   TRANSPORT          GESTION FINANCIÈRE  AUTRES        (records:
   (parent loop)   (bus assign)       (invoices/payments) (canteen…)    absences,
        │              │                     │               │           grades…)
        └──────────────┴─────────┬───────────┴───────────────┘
                                 ▼
                      SUIVI ET RAPPORTS  (analyzes all of it)
                                 │
                                 ▼
                        TABLEAU DE BORD  (surfaces pending work as queues)

   USER / HR menu  — runs alongside, for staff accounts & time tracking
```

**In short:** *Paramétrage* sets the rules → *Inscriptions* fills the school → *Scolarité* runs daily academic life → *Communication / Transport / Finance / Autres* serve enrolled students → *Rapports* analyze → *Tableau de bord* surfaces what needs doing. The whole thing is scoped by **school + academic year** and driven by the **parent↔staff loop**.
