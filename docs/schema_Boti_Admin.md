# Boti School – Admin System Schema

## 1. Global structure

The admin portal is organized around a **top navigation bar** (modules) and a **top-right user/HR menu**. Below sit the dashboard widgets and, inside each module, the working screens.

```
Top navigation
├── Tableau de bord
├── Communication
├── Scolarité
├── Suivi et rapports
├── Suivi des inscriptions
├── Transport
├── Gestion financière
├── Autres modules
└── Paramétrage

User / HR menu (top-right, e.g. "BOUIRIG MERIAME")
├── Mon profil
├── Pointage
├── Mon Scan
└── Se déconnecter
```

---

## 2. Top navigation modules

### 2.1 Tableau de bord (Dashboard)

**Purpose:** Central overview of key indicators and quick actions for school management.

**Main widgets (examples from current page):**

- **Messages non répondus**
  - List of recent parent–school conversations waiting for reply (chat threads).
  - Each item shows: parent name, student name, class, message excerpt, date/time, sender type (Parent/Staff).
- **Devoirs / ressources / albums / demandes à valider**
  - Tabs for "devoirs à valider", "ressources à valider", "album à valider", "demandes non traitées".
  - Each tab shows pending items requiring administrator or pedagogical validation.
- **Élèves sans code Massar**
  - Alert listing students missing the official Massar code for a given academic year (e.g. promotion 2025/2026).
  - Link to list view of concerned students.
- **Avertissement des absences**
  - Indicator showing number of students with critical or successive absences (e.g. 37).
  - Link "Consulter la liste" to detailed absence warnings view.
- **Connexions sur l'application mobile**
  - Widget summarising recent connections / active users on the mobile app (parents, students, teachers).
- **Anniversaires**
  - Today's birthdays: list of students with link to student profile.
  - Upcoming birthdays: list with date (e.g. 22-06) and link to student profile.
- **Note interne (Internal notes)**
  - Latest internal memo (title, date, link "Lire plus" to full content).
  - Used to broadcast internal information such as exam programs, procedures, etc.
- **Dernières tâches**
  - List of pending or recently completed tasks for the admin user; can be empty ("Aucune tâche").

### 2.2 Communication

**Purpose:** Manage all school communication flows (internal notes, chats, announcements, resources…).

**Submodules:**

- Internal notes (notes internes)
- Parent–school chat threads
- Broadcast messages (email/SMS/push)
- Educational contents (resources, homework, albums)
- Notification management (validation queues)

### 2.3 Scolarité (Schooling)

**Purpose:** Core academic administration: students, classes, teachers, timetable, evaluations, absences, discipline.

**Expected submodules:**

- **Élèves** — Student profiles, inscriptions, academic history.
- **Classes / niveaux / groupes** — Class structure and level configuration.
- **Enseignants** — Teacher list and assignments.
- **Emploi du temps** — Timetable management.
- **Evaluations et bulletins** — Exams, grades, report cards.
- **Absences et retards** — Daily attendance, standard and justified absences.
- **Discipline** — Disciplinary incidents and follow-up.

### 2.4 Suivi et rapports

**Purpose:** Monitoring and reporting for academic and administrative indicators.

**Expected submodules:**

- Rapports de fréquentation (absences, retards, avertissements).
- Statistiques des résultats (notes, moyennes, success rates).
- Rapports par classe, niveau, matière, enseignant.
- Exportations (PDF/Excel) for management and inspection.

### 2.5 Suivi des inscriptions

**URL:** `/admin/inscriptions` (direct link visible in menu).

**Purpose:** Manage admission and registration workflow for each academic year.

**Expected submodules:**

- **Demandes d'inscription** — New applications, status: en attente / acceptée / refusée / en cours.
- **Dossiers des élèves** — Required documents, completeness check, Massar code association.
- **Promotions** — Yearly cohorts (e.g. 2025/2026) and allocation to classes.
- **Paiement des frais d'inscription** (if coupled with finance module).
- **Rapports d'inscription** (nombre de demandes, taux de conversion).

### 2.6 Transport

**Purpose:** Manage school transport services.

**Expected submodules:**

- **Lignes de transport** — Bus lines, stops, schedules.
- **Élèves transportés** — Assign students to lines/stops.
- **Personnel de transport** — Drivers, assistants, contact details.
- **Suivi des paiements transport** — If integrated with financial module.
- **Rapports de présence transport.**

### 2.7 Gestion financière

**Purpose:** Financial management of tuition and related fees.

**Expected submodules:**

- **Tarification** — Fee structures by level, service (scolarité, transport, cantine, activités).
- **Facturation** — Invoice generation for each student/parent.
- **Encaissements** — Payments received (cash, cheque, virement, online).
- **Impayés / retards de paiement** — Follow-up of unpaid invoices, reminders.
- **Rapports financiers** — Revenue per period, per service, per level.

### 2.8 Autres modules

**Purpose:** Additional modules beyond core schooling, finance and transport.

**Possible submodules (speculative, to confirm in UI):**

- Cantine / restauration.
- Activités parascolaires / clubs.
- Gestion des objets perdus (referenced in a dashboard tab "objets perdus").
- Stock / matériel.
- Documentation (library).

### 2.9 Paramétrage (Settings)

**Purpose:** Global configuration of the platform for the institution.

**Expected submodules:**

- **Établissement / groupe scolaire** — School identity, contact info, logos.
- **Année scolaire / périodes** — Academic years, terms, calendars.
- **Utilisateurs et rôles** — Admins, secretariat, teachers, rights matrix.
- **Matières / coefficients / barèmes** — Subjects and grading rules.
- **Modèles de communication** — Templates for SMS, email, push notifications.
- **Intégrations** — External services (payment gateways, etc.).

---

## 3. User account and HR area

Visible in top-right user menu (e.g. "BOUIRIG MERIAME").

### 3.1 Mon profil

- View and edit personal information (name, contact, photo, role).
- Language / notification preferences.

### 3.2 Pointage (Time tracking)

- Access to attendance/clock-in history for staff member.
- Summary of hours, late arrivals, absences.

### 3.3 Mon Scan

- Interface for QR/RFID or code-based scan used for pointage.
- Likely used on mobile or with a scanner in office.

### 3.4 Se déconnecter

- Logout from admin portal.

---

## 4. Entity model (conceptual)

This section captures main entities and relationships needed when reproducing the system.

### 4.1 Core entities

- **Établissement** — `id`, name, address, contact info, logo, academic settings.
- **Année scolaire / promotion** — `id`, label (2025/2026), start/end dates, status (active/archived). Belongs to one établissement; has many classes, students, inscriptions.
- **Élève** — `id`, name, date of birth, code Massar, gender, status, photo. Belongs to one or more classes per year; has one or more responsables (parents); has many absences, evaluations, inscriptions.
- **Responsable (Parent/Tutor)** — `id`, name, contact info, login credentials. Linked to one or more students; has chat conversations; receives notifications.
- **Classe / Groupe** — `id`, label (CM1 Red, MS WHITE, etc.), level, capacity. Belongs to a promotion; has many students; has many teachers.
- **Enseignant (Teacher)** — `id`, name, contact, subjects. Assigned to classes and subjects; involved in evaluations, attendance, communication.

### 4.2 Academic entities

- **Matière** — `id`, name, coefficient, level.
- **Evaluation** — `id`, type (exam, quiz), date, period, subject, max score. Belongs to class and subject; has many student marks.
- **Note (mark)** — `student_id`, `evaluation_id`, score, comments.
- **Absence / Retard** — `id`, `student_id`, date, session, type (absence/retard), justification, status. Used in dashboards (Avertissement des absences).
- **Discipline** — `id`, `student_id`, date, type, description, follow-up.

### 4.3 Communication entities

- **Chat thread** — `id`, participants (parent, staff), linked student, status (open/closed), last activity date. Used in dashboard "messages non répondus".
- **Message** — `id`, `thread_id`, `author_id`, text, timestamp, type (parent/staff).
- **Note interne** — `id`, title, content, publication date, visibility (staff only). Example: "CE6 - Programme Examen Blanc n°1 - 10/06/2026".
- **Ressource pédagogique** — `id`, title, type (doc, video, link), class/subject, validation status.
- **Devoir (homework)** — `id`, title, due date, class/subject, teacher, validation status.
- **Album** — `id`, title, photos count, visibility, validation status.
- **Demande (request)** — `id`, `parent_id`, type (attestation, rendez-vous, etc.), status (non traitée, en cours, traitée). Surfaces in dashboard "demandes non traitées".

### 4.4 HR and pointage entities

- **Personnel** — `id`, name, role (admin, teacher, staff), contact, contract info.
- **Pointage (Time entry)** — `id`, `personnel_id`, date, time, type (in/out), source (scan/manual). Used in "Pointage" and "Mon Scan".

### 4.5 Transport and finance entities

- **Ligne de transport** — `id`, name, route description, driver, capacity.
- **Inscription transport** — `id`, `student_id`, `line_id`, period, fee.
- **Tarif** — `id`, service type (scolarité, transport), level, amount.
- **Facture** — `id`, `student_id`, period, total amount, due date, status.
- **Paiement** — `id`, `invoice_id`, amount, date, method.

---

## 5. Workflow sketches

### 5.1 Example: Parent–school communication

1. Parent sends a message from mobile app linked to a student.
2. System creates or updates a chat thread; status becomes "non répondu".
3. Dashboard "messages non répondus" shows the new thread with excerpt, date, and parent/child/class.
4. Staff opens thread, replies, optionally changes status to "répondu/clos".
5. Parent receives notification on mobile app.

### 5.2 Example: Absence alert

1. Teacher records daily absences for the class.
2. System aggregates absences per student and applies alert rules (e.g. successive or high count).
3. Students exceeding thresholds appear in "Avertissement des absences" widget with link to detailed list.
4. Administration contacts parents and logs follow-up.

---

## 6. How to refine this schema

Currently only the main menu and some dashboard tabs are visible; submenus inside each module (Communication, Scolarité, etc.) are not yet expanded in the captured HTML.

To get a fully accurate schema identical to Boti:

1. **Navigate:** Open each top menu ("Communication", "Scolarité", etc.), expand all submenus, and keep that page open.
2. **Ask again:** "I am on Communication > [submenu name], please map this section."
3. The page structure will be read and new sections (menus, screens, entities, workflows) added to this file until the spec is complete.

**Next step suggestion:** "I just clicked on 'Communication', please map all submenus you see," and this file will be extended.
