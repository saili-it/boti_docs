# Boti-like School Platform – Functional Schema

## 1. Top-level modules

- Tableau de bord (Dashboard)
- Communication
- Scolarité
- Suivi et rapports
- Suivi des inscriptions
- Transport
- Gestion financière
- Autres modules
- Paramétrage
- User menu (Profil, Pointage, Mon Scan, Déconnexion)

All modules are accessible from the main navigation bar. [page:1]

---

## 2. Core domain model (conceptual)

### 2.1. Identity and roles

- **School**
- **AcademicYear**
- **User**
  - Attributes: login, password hash, role, language, etc.
- **Role**
  - Examples: Admin, Direction, Teacher, Encadrant, Parent, Accountant.
- **Teacher**
- **Staff / Encadrant**
- **Parent / Family**

Relationships:

- School 1‑N AcademicYear
- User 1‑1 Teacher / Staff / Parent (depending on role)
- Family 1‑N Student

---

### 2.2. Students and classes

- **Student** (Base d’Elèves)
- **Class** (Classes)
- **Enrollment**
- **Course / Subject**

Relationships:

- AcademicYear 1‑N Class
- Class 1‑N Enrollment
- Enrollment N‑1 Student
- Class 1‑N Course
- Teacher 1‑N Course

---

### 2.3. Attendance and discipline

- **AttendanceSession**
- **AttendanceRecord**
- **DisciplineAction**

Relationships:

- Class 1‑N AttendanceSession
- AttendanceSession 1‑N AttendanceRecord
- Student 1‑N AttendanceRecord
- Student 1‑N DisciplineAction

---

### 2.4. Evaluations and competencies

- **Evaluation** (exam/test configuration)
- **Grade / Mark**
- **Competency**
- **CompetencyEvaluation**
- **LearningGrid** (Grille d’apprentissage)
- **EducationalGame / Quiz**

Relationships:

- Class 1‑N Evaluation
- Course 1‑N Evaluation
- Evaluation 1‑N Grade
- Student 1‑N Grade
- Competency 1‑N CompetencyEvaluation
- Student 1‑N CompetencyEvaluation
- LearningGrid 1‑N Competency
- Course 1‑N EducationalGame

---

### 2.5. Timetables and tasks

- **TimetableEntry** (Emploi du temps)
- **InternalTask** (Tâches internes)

Relationships:

- Class 1‑N TimetableEntry
- Course 1‑N TimetableEntry
- Teacher 1‑N TimetableEntry
- User 1‑N InternalTask

---

### 2.6. Admissions, transport, finance (inferred modules)

- **EnrollmentApplication** (Suivi des inscriptions)
- **BusRoute**, **BusStop**, **TransportAssignment** (Transport)
- **FeeType**, **Invoice**, **Payment** (Gestion financière)

Relationships:

- Family 1‑N EnrollmentApplication
- EnrollmentApplication 0‑1 Enrollment
- BusRoute 1‑N BusStop
- BusRoute 1‑N TransportAssignment
- Student 1‑N TransportAssignment
- Family 1‑N Invoice
- Invoice 1‑N Payment

---

### 2.7. Communication and reporting

- **Announcement / Content** (Communication)
- **Message / Notification**
- **ReportDefinition**
- **GeneratedReport**

---

### 2.8. HR and time tracking

- **TimeClockEntry** (Pointage / Mon Scan)
- **StaffSchedule**

Relationships:

- User 1‑N TimeClockEntry

---

## 3. Page-level actions (what each page does)

> Note: This is based on menu labels and the visible “Saisie d'Absences & Actions de discipline” page, without triggering any actions. [page:1]

### 3.1. User menu

- Mon Profil (`/admin/utilisateurs/view/{id}`)
  - View user profile data (read).
  - Edit personal information (likely: edit).
- Pointage (`/admin/rh/pointage/history`)
  - View own time clock history.
  - Filter by dates / periods.
- Mon Scan (`/admin/rh/pointage/scan`)
  - Register a time‑clock scan (check‑in/check‑out).
- Se déconnecter (`/login?logout`)
  - Log out of the session.

### 3.2. Tableau de bord (`/admin/`)

- View global KPIs (students, classes, attendance, financial summaries).
- Access shortcuts to frequent modules (absences, evaluations, inscriptions).
- See alerts (pending validations, unpaid invoices, etc.).

---

## 4. Scolarité module – pages and actions

### 4.1. Absences & discipline (`/admin/absences`)

Current visible page: “Saisie d'Absences & Actions de discipline”. [page:1]

- Filter by class and date. [page:1]
- Display list of students for the selected class/date. [page:1]
- Enter attendance status for each student.
- Record discipline actions for a student on that date.
- Save or update attendance and discipline records for the session.

### 4.2. Evaluations & notes (`/admin/evaluations`)

- Create evaluations (exams/tests) for a class and subject.
- Define evaluation parameters (date, coefficient, type).
- Enter marks/grades per student.
- Edit or delete evaluations and associated grades.

### 4.3. Évaluations à valider (`/admin/evaluations/examens_temporaire`)

- List evaluations awaiting validation.
- Review entered grades.
- Approve/validate or reject/send back evaluations.
- Lock grades after validation to prevent further changes.

### 4.4. Base d'Elèves (`/admin/eleves`)

- List all students with filters (class, status, year).
- View individual student details.
- Create new student records.
- Edit student info (contact, health, academic).
- Archive/deactivate students.

### 4.5. Emploi du temps (`/admin/cours`)

- Manage timetable per class and teacher.
- Define course slots (day, time, room, subject).
- Edit or delete timetable entries.
- Possibly duplicate timetables across weeks.

### 4.6. Jeux éducatifs (`/admin/quiz`)

- Create educational quizzes/games linked to subjects or classes.
- Define questions, answers, scoring.
- Assign quizzes to classes.
- View results/participation.

### 4.7. Evaluation des compétences (`/admin/competences/comp_evaluation`)

- Select class and student to assess competencies.
- Enter competency levels (e.g., Not acquired, In progress, Acquired).
- Save and update competency evaluations.
- Generate competency reports per student.

### 4.8. Grille d'apprentissage (`/admin/learn`)

- Define learning grids / skill lists per level or subject.
- Group competencies into domains.
- Edit and reorganize competencies.
- Associate grids with classes or curricula.

### 4.9. Enseignants (`/admin/enseignants`)

- List all teachers.
- Create and edit teacher profiles.
- Assign teachers to classes and subjects.
- Manage teacher status (active, archived).

### 4.10. Base d'encadrants (`/admin/encadrants`)

- List non‑teaching staff and supervisors.
- Create/edit encadrant profiles.
- Assign roles (surveillance, administration, etc.).
- Manage work status.

### 4.11. Familles (`/admin/parents`)

- List families/parents.
- Create parent accounts and link them to students.
- Edit contact info and communication preferences.
- See children associated with each family.

### 4.12. Classes (`/admin/classes`)

- Create and configure classes (name, level, capacity, year).
- Assign main teacher and other staff.
- Manage class composition (students list).
- Archive classes at end of academic year.

### 4.13. Tâches Internes (`/admin/ti_taches`)

- Create internal tasks for staff.
- Assign tasks to users, set due dates and priorities.
- Update task status (to do, in progress, done).
- Filter tasks by assignee, status, or module.

---

## 5. Other modules (based on menu only)

The menu lists these modules without showing sub‑items. [page:1]

### 5.1. Communication (`/admin/contents`)

- Publish news, circulars, and announcements.
- Target audiences (all, specific classes, parents, teachers).
- Manage publication dates and visibility.
- Possibly send notifications (email, app push).

### 5.2. Suivi et rapports

- Generate reports on attendance, grades, discipline.
- Filter by class, period, teacher, etc.
- Export data (PDF, Excel).
- Save favorite report definitions.

### 5.3. Suivi des inscriptions (`/admin/inscriptions`)

- Manage inquiry and application pipeline.
- Create new pre‑registrations.
- Track status (new, documents received, admitted, rejected).
- Convert accepted applications into student enrollments.

### 5.4. Transport

- Configure bus routes and stops.
- Assign students to routes and stops.
- Track transport attendance and incidents.
- Print lists for drivers.

### 5.5. Gestion financière

- Define fee types (tuition, transport, canteen).
- Generate invoices per family.
- Record payments and view balance.
- Follow up on unpaid fees.

### 5.6. Autres modules

- Access extra features like library, canteen, extracurricular, etc.
- Each sub‑module will have its own CRUD and reporting actions.

### 5.7. Paramétrage

- Global system settings (school info, academic years).
- Grading scales, attendance statuses, discipline types.
- User and role management.
- Notification templates and branding.

---

## 6. Simple page–action table

| Page / Menu item              | Typical actions                                                                 |
|------------------------------|---------------------------------------------------------------------------------|
| Tableau de bord              | View KPIs, quick links, alerts                                                 |
| Absences & discipline        | Search by class/date, list students, enter/update attendance, log discipline   |
| Evaluations & notes          | Create evaluations, enter/edit grades, delete evaluation                       |
| Évaluations à valider        | Review evaluations, validate/lock or reject                                    |
| Base d’Elèves                | List, filter, create, edit, archive students                                   |
| Emploi du temps              | Create/edit/delete timetable entries                                           |
| Jeux éducatifs               | Create quizzes, assign to classes, view results                                |
| Evaluation des compétences   | Enter/update competency levels per student                                     |
| Grille d’apprentissage       | Define/edit learning grids and competencies                                    |
| Enseignants                  | List, create, edit, archive teachers                                           |
| Base d’encadrants            | List, create, edit staff                                                       |
| Familles                     | List, create, edit parents, link to students                                   |
| Classes                      | Create/edit/archive classes, manage membership                                 |
| Tâches internes              | Create tasks, assign, update status                                            |
| Communication                | Create/edit/publish announcements, manage audiences                            |
| Suivi et rapports            | Configure filters, generate/export reports                                     |
| Suivi des inscriptions       | Manage pre‑registrations, track statuses, convert to enrollment                |
| Transport                    | Configure routes/stops, assign students, track attendance                      |
| Gestion financière           | Configure fees, issue invoices, record payments                                |
| Autres modules               | Access extra feature pages, CRUD as needed                                     |
| Paramétrage                  | Manage global settings, roles, scales, statuses                                |
| Mon Profil                   | View/edit own profile                                                           |
| Pointage / Mon Scan          | View time history, register scans                                              |
| Se déconnecter               | End session                                                                     |

---

You can copy this Markdown into a `.md` file directly. To get a PDF, either:

- Paste into a Markdown editor (like VS Code, Obsidian, or an online editor) and export to PDF, **or**
- Print the rendered page from your browser to “Save as PDF”.