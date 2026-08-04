# Boti — Tables et relations (base PostgreSQL)

**52 tables · 106 clés étrangères · 8 domaines.**

Généré le 2026-08-03 depuis `packages/core/prisma/schema/*.prisma`. Les noms affichés sont ceux des tables et colonnes PostgreSQL — ce schéma ne contient aucun `@map` de colonne, les noms Prisma sont donc les noms réels. Les colonnes, contraintes d'unicité et comportements `ON DELETE` sont lus dans le schéma, pas résumés à la main.

> Ce document décrit la base **telle qu'elle est implémentée**. Pour le modèle *fonctionnel* (la cible métier, indépendante du code), voir [`schema_Boti.md`](schema_Boti.md).

## Sommaire

- [Organisation](#organisation) — 12 tables : `groups`, `schools`, `sites`, `rooms`, `bank_accounts`, `academic_years`, `periods`, `period_templates`, `period_template_slots`, `levels`, `classes`, `enrollment_objectives`
- [Accès & rôles](#acces-roles) — 4 tables : `users`, `user_schools`, `roles`, `role_permissions`
- [Personnes](#personnes) — 4 tables : `students`, `parents`, `student_guardians`, `employees`
- [Admission — CRM & tests](#admission-crm-tests) — 8 tables : `preinscriptions`, `prospects`, `prospect_students`, `test_templates`, `test_questions`, `test_options`, `test_attempts`, `test_answers`
- [Inscription & scolarité](#inscription-scolarite) — 6 tables : `inscriptions`, `inscription_services`, `inscription_discounts`, `enrollments`, `end_of_year_decisions`, `student_exit_documents`
- [Tarification](#tarification) — 5 tables : `services`, `grille_tarifs`, `level_tuitions`, `discounts`, `discount_reasons`
- [Facturation & encaissement](#facturation-encaissement) — 9 tables : `factures`, `facture_lines`, `payments`, `receipts`, `echeances`, `echeance_lines`, `echeance_allocations`, `encaissements`, `document_sequences`
- [Documents & dépenses](#documents-depenses) — 4 tables : `document_types`, `inscription_documents`, `expense_rubriques`, `expenses`
- [Annexe — toutes les relations](#annexe)

## Comment lire ce document

- **PK** : clé primaire · **FK** : clé étrangère · *unique* : contrainte sur la colonne seule.
- **Unicité** liste les contraintes composites — une colonne qui n'en est qu'un membre n'est pas unique à elle seule.
- `On delete` dit ce qui arrive à la ligne quand sa cible disparaît :
  - `Cascade` — la ligne est supprimée avec sa cible ;
  - `SetNull` — la ligne survit, la colonne est vidée ;
  - `Restrict` — la suppression de la cible est refusée tant que la ligne existe ;
  - `défaut` — comportement PostgreSQL par défaut (`NO ACTION`).

- **Trois clés transversales** — `schools` (32 tables y pointent, c'est la clé multi-établissement), `levels` et `academic_years`. Leurs liaisons ne sont dessinées que dans le diagramme *Organisation* : ailleurs, elles noieraient toutes les autres sous un éventail de traits identiques. Elles restent listées table par table et dans l'annexe.
- Les descriptions en citation (`>`) sont les commentaires du schéma Prisma, repris tels quels (ils sont en anglais dans le code).

---

<a id="organisation"></a>

## Organisation

Le squelette multi-établissement : le groupe, ses écoles et leurs sites, les années scolaires découpées en périodes, les niveaux et les classes.

```mermaid
erDiagram
  schools ||--o{ academic_years : "schoolId"
  academic_years ||--o{ periods : "academicYearId"
  schools ||--o{ period_templates : "schoolId"
  period_templates ||--o{ period_template_slots : "templateId"
  classes |o--o{ enrollments : "classId"
  schools ||--o{ classes : "schoolId"
  levels ||--o{ classes : "levelId"
  academic_years ||--o{ classes : "academicYearId"
  sites |o--o{ classes : "siteId"
  levels |o--o{ levels : "nextLevelId"
  schools ||--o{ enrollment_objectives : "schoolId"
  academic_years ||--o{ enrollment_objectives : "academicYearId"
  levels ||--o{ enrollment_objectives : "levelId"
  schools ||--o{ rooms : "schoolId"
  sites |o--o{ rooms : "siteId"
  groups ||--o{ schools : "groupId"
  schools ||--o{ bank_accounts : "schoolId"
  schools ||--o{ sites : "schoolId"
```

<a id="groups"></a>

### `groups`

Modèle Prisma : `Group` · `group.prisma`

> A Groupe Scolaire:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `name` | text | — |
| `code` | text | unique, nullable |
| `address` | text | nullable |
| `phone` | text | nullable |
| `email` | text | nullable |
| `logo` | text | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Référencée par** : [`schools`](#schools)

<a id="schools"></a>

### `schools`

Modèle Prisma : `School` · `school.prisma`

> An établissement (school).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `groupId` | text | FK → `groups` |
| `name` | text | — |
| `nAutorisation` | text | nullable |
| `ville` | text | nullable |
| `address` | text | nullable |
| `phone` | text | nullable |
| `email` | text | nullable |
| `logo` | text | nullable |
| `yearStartDay` | int | — |
| `yearStartMonth` | int | — |
| `yearEndDay` | int | — |
| `yearEndMonth` | int | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`groups`](#groups) | `groupId` | `Cascade` |

**Référencée par** : [`academic_years`](#academic_years) · [`period_templates`](#period_templates) · [`enrollments`](#enrollments) · [`test_templates`](#test_templates) · [`factures`](#factures) · [`echeances`](#echeances) · [`encaissements`](#encaissements) · [`receipts`](#receipts) · [`classes`](#classes) · [`document_types`](#document_types) · [`employees`](#employees) · [`end_of_year_decisions`](#end_of_year_decisions) · [`expense_rubriques`](#expense_rubriques) · [`expenses`](#expenses) · [`services`](#services) · [`grille_tarifs`](#grille_tarifs) · [`level_tuitions`](#level_tuitions) · [`discount_reasons`](#discount_reasons) · [`discounts`](#discounts) · [`inscriptions`](#inscriptions) · [`preinscriptions`](#preinscriptions) · [`users`](#users) · [`user_schools`](#user_schools) · [`parents`](#parents) · [`students`](#students) · [`enrollment_objectives`](#enrollment_objectives) · [`prospects`](#prospects) · [`role_permissions`](#role_permissions) · [`rooms`](#rooms) · [`bank_accounts`](#bank_accounts) · [`document_sequences`](#document_sequences) · [`sites`](#sites)

<a id="sites"></a>

### `sites`

Modèle Prisma : `Site` · `site.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `name` | text | — |
| `address` | text | nullable |
| `gsm` | text | nullable |
| `email` | text | nullable |
| `description` | text | nullable |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`classes`](#classes) · [`rooms`](#rooms)

<a id="rooms"></a>

### `rooms`

Modèle Prisma : `Room` · `room.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `siteId` | text | FK → `sites`, nullable |
| `name` | text | — |
| `code` | text | nullable |
| `capacity` | int | — |
| `type` | text | — |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + name`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`sites`](#sites) | `siteId` *(nullable)* | `SetNull` |

<a id="bank_accounts"></a>

### `bank_accounts`

Modèle Prisma : `BankAccount` · `school.prisma`

> A bank account belonging to an établissement (Comptes bancaires).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `banque` | text | — |
| `agence` | text | nullable |
| `rib` | text | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

<a id="academic_years"></a>

### `academic_years`

Modèle Prisma : `AcademicYear` · `academic-year.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `label` | text | — |
| `startDate` | timestamp | — |
| `endDate` | timestamp | — |
| `status` | text | — |
| `isCurrent` | bool | — |
| `reopenedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + label`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`periods`](#periods) · [`enrollments`](#enrollments) · [`classes`](#classes) · [`end_of_year_decisions`](#end_of_year_decisions) · [`end_of_year_decisions`](#end_of_year_decisions) · [`inscriptions`](#inscriptions) · [`preinscriptions`](#preinscriptions) · [`enrollment_objectives`](#enrollment_objectives) · [`prospect_students`](#prospect_students)

<a id="periods"></a>

### `periods`

Modèle Prisma : `Period` · `academic-year.prisma`

> Concrete period rows per (année, cycle) — evaluations FK to them.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `academicYearId` | text | FK → `academic_years` |
| `cycle` | text | — |
| `type` | text | — |
| `label` | text | — |
| `startDate` | timestamp | — |
| `endDate` | timestamp | — |
| `order` | int | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `academicYearId + cycle + order`

| Référence | Via | On delete |
| --- | --- | --- |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |

<a id="period_templates"></a>

### `period_templates`

Modèle Prisma : `PeriodTemplate` · `academic-year.prisma`

> The période schedule defined ONCE per (établissement, cycle).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `cycle` | text | — |
| `type` | text | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + cycle`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`period_template_slots`](#period_template_slots)

<a id="period_template_slots"></a>

### `period_template_slots`

Modèle Prisma : `PeriodTemplateSlot` · `academic-year.prisma`

> One période boundary of a template (jour+mois only — the année is inferred).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `templateId` | text | FK → `period_templates` |
| `order` | int | — |
| `startDay` | int | — |
| `startMonth` | int | — |
| `endDay` | int | — |
| `endMonth` | int | — |

**Unicité** : `templateId + order`

| Référence | Via | On delete |
| --- | --- | --- |
| [`period_templates`](#period_templates) | `templateId` | `Cascade` |

<a id="levels"></a>

### `levels`

Modèle Prisma : `Level` · `level.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `cycle` | text | — |
| `code` | text | nullable |
| `labelFr` | text | — |
| `labelAr` | text | nullable |
| `labelMassar` | text | nullable |
| `order` | int | — |
| `nextLevelId` | text | FK → `levels`, nullable |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`levels`](#levels) | `nextLevelId` *(nullable)* | `SetNull` |

**Référencée par** : [`enrollments`](#enrollments) · [`test_templates`](#test_templates) · [`classes`](#classes) · [`grille_tarifs`](#grille_tarifs) · [`level_tuitions`](#level_tuitions) · [`inscriptions`](#inscriptions) · [`preinscriptions`](#preinscriptions) · [`levels`](#levels) · [`enrollment_objectives`](#enrollment_objectives) · [`prospect_students`](#prospect_students)

<a id="classes"></a>

### `classes`

Modèle Prisma : `Class` · `class.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `levelId` | text | FK → `levels` |
| `academicYearId` | text | FK → `academic_years` |
| `siteId` | text | FK → `sites`, nullable |
| `section` | text | — |
| `displayName` | text | — |
| `masarTitle` | text | nullable |
| `capacity` | int | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `academicYearId + levelId + section + siteId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `défaut` |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |
| [`sites`](#sites) | `siteId` *(nullable)* | `défaut` |

**Référencée par** : [`enrollments`](#enrollments)

<a id="enrollment_objectives"></a>

### `enrollment_objectives`

Modèle Prisma : `EnrollmentObjective` · `planification.prisma`

> Planification — enrollment objectives per niveau for an année scolaire.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `academicYearId` | text | FK → `academic_years` |
| `levelId` | text | FK → `levels` |
| `targetClasses` | int | — |
| `targetAvgPerClass` | int | — |
| `targetHeadcount` | int | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + academicYearId + levelId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `défaut` |

---

<a id="acces-roles"></a>

## Accès & rôles

Qui peut faire quoi, école par école. Un utilisateur est rattaché à plusieurs écoles avec un rôle par rattachement ; le rôle porte des permissions.

```mermaid
erDiagram
  employees |o--o{ users : "employeeId"
  roles ||--o{ users : "role"
  users ||--o{ user_schools : "userId"
  roles ||--o{ user_schools : "role"
  users |o--o| parents : "userId"
  roles ||--o{ role_permissions : "roleId"
```

<a id="users"></a>

### `users`

Modèle Prisma : `User` · `people.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools`, nullable |
| `email` | text | unique |
| `password` | text | — |
| `role` | text | FK → `roles` |
| `isActive` | bool | — |
| `employeeId` | text | FK → `employees`, nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` *(nullable)* | `SetNull` |
| [`employees`](#employees) | `employeeId` *(nullable)* | `SetNull` |
| [`roles`](#roles) | `role` | `défaut` |

**Référencée par** : [`user_schools`](#user_schools) · [`parents`](#parents)

<a id="user_schools"></a>

### `user_schools`

Modèle Prisma : `UserSchool` · `people.prisma`

> A user's membership in an établissement, with the role they hold THERE.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `userId` | text | FK → `users` |
| `schoolId` | text | FK → `schools` |
| `role` | text | FK → `roles` |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `userId + schoolId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`users`](#users) | `userId` | `Cascade` |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`roles`](#roles) | `role` | `défaut` |

<a id="roles"></a>

### `roles`

Modèle Prisma : `Role` · `rbac.prisma`

> A role groups a set of permissions.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `name` | text | unique |
| `label` | text | — |
| `isSystem` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Référencée par** : [`users`](#users) · [`user_schools`](#user_schools) · [`role_permissions`](#role_permissions)

<a id="role_permissions"></a>

### `role_permissions`

Modèle Prisma : `RolePermission` · `rbac.prisma`

> One permission grant for a role IN A SPECIFIC ÉTABLISSEMENT.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `roleId` | text | FK → `roles` |
| `schoolId` | text | FK → `schools` |
| `permission` | text | — |
| `createdAt` | timestamp | — |

**Unicité** : `roleId + schoolId + permission`

| Référence | Via | On delete |
| --- | --- | --- |
| [`roles`](#roles) | `roleId` | `Cascade` |
| [`schools`](#schools) | `schoolId` | `Cascade` |

---

<a id="personnes"></a>

## Personnes

Les élèves, leurs parents/tuteurs et les employés. Un élève peut avoir plusieurs tuteurs, chacun avec son lien de parenté.

```mermaid
erDiagram
  students ||--o{ enrollments : "studentId"
  students ||--o{ end_of_year_decisions : "studentId"
  students |o--o{ inscriptions : "studentId"
  employees |o--o{ users : "employeeId"
  users |o--o| parents : "userId"
  parents |o--o{ students : "parentId"
  students ||--o{ student_guardians : "studentId"
  parents ||--o{ student_guardians : "parentId"
  parents |o--o{ prospects : "parentId"
```

<a id="students"></a>

### `students`

Modèle Prisma : `Student` · `people.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `parentId` | text | FK → `parents`, nullable |
| `firstName` | text | — |
| `lastName` | text | — |
| `firstNameAr` | text | nullable |
| `lastNameAr` | text | nullable |
| `dateOfBirth` | timestamp | nullable |
| `birthPlace` | text | nullable |
| `masarCode` | text | nullable |
| `matricule` | text | nullable |
| `cin` | text | nullable |
| `gender` | text | nullable |
| `email` | text | nullable |
| `phone` | text | nullable |
| `address` | text | nullable |
| `quartier` | text | nullable |
| `previousSchool` | text | nullable |
| `inscriptionDate` | timestamp | nullable |
| `entryDate` | timestamp | nullable |
| `photo` | text | nullable |
| `status` | text | — |
| `archiveReason` | text | nullable |
| `archivedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + matricule`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`parents`](#parents) | `parentId` *(nullable)* | `SetNull` |

**Référencée par** : [`enrollments`](#enrollments) · [`end_of_year_decisions`](#end_of_year_decisions) · [`inscriptions`](#inscriptions) · [`student_guardians`](#student_guardians)

<a id="parents"></a>

### `parents`

Modèle Prisma : `Parent` · `people.prisma`

> A Parent is a CLIENT (responsable) of the école.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools`, nullable |
| `userId` | text | FK → `users`, unique, nullable |
| `firstName` | text | nullable |
| `lastName` | text | nullable |
| `phone` | text | nullable |
| `email` | text | nullable |
| `address` | text | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` *(nullable)* | `SetNull` |
| [`users`](#users) | `userId` *(nullable)* | `Cascade` |

**Référencée par** : [`students`](#students) · [`student_guardians`](#student_guardians) · [`prospects`](#prospects)

<a id="student_guardians"></a>

### `student_guardians`

Modèle Prisma : `StudentGuardian` · `people.prisma`

> A tuteur (guardian) link:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `studentId` | text | FK → `students` |
| `parentId` | text | FK → `parents` |
| `relationship` | text | — |
| `isPrimary` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `studentId + parentId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`students`](#students) | `studentId` | `Cascade` |
| [`parents`](#parents) | `parentId` | `Cascade` |

<a id="employees"></a>

### `employees`

Modèle Prisma : `Employee` · `employee.prisma`

> An employee (staff member) of an établissement — an HR record for a person.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `firstName` | text | — |
| `lastName` | text | — |
| `email` | text | nullable |
| `phone` | text | nullable |
| `jobTitle` | text | nullable |
| `type` | text | — |
| `hireDate` | timestamp | nullable |
| `isActive` | bool | — |
| `status` | text | — |
| `archiveReason` | text | nullable |
| `archivedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`users`](#users)

---

<a id="admission-crm-tests"></a>

## Admission — CRM & tests

La porte d'entrée : le lead (préinscription), le dossier famille (prospect + ses élèves) et le test d'admission passé au stade prospect.

```mermaid
erDiagram
  test_templates ||--o{ test_questions : "templateId"
  test_questions ||--o{ test_options : "questionId"
  inscriptions |o--o{ test_attempts : "inscriptionId"
  prospect_students |o--o{ test_attempts : "prospectStudentId"
  test_templates ||--o{ test_attempts : "templateId"
  test_attempts ||--o{ test_answers : "attemptId"
  test_questions ||--o{ test_answers : "questionId"
  preinscriptions |o--o| inscriptions : "preinscriptionId"
  prospects |o--o{ inscriptions : "prospectId"
  parents |o--o{ prospects : "parentId"
  prospects ||--o{ prospect_students : "prospectId"
  inscriptions |o--o| prospect_students : "inscriptionId"
```

<a id="preinscriptions"></a>

### `preinscriptions`

Modèle Prisma : `Preinscription` · `inscription.prisma`

> An optional front-door application.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `academicYearId` | text | FK → `academic_years` |
| `levelId` | text | FK → `levels`, nullable |
| `firstName` | text | — |
| `lastName` | text | — |
| `contactName` | text | nullable |
| `contactPhone` | text | nullable |
| `contactEmail` | text | nullable |
| `notes` | text | nullable |
| `status` | text | — |
| `appointmentAt` | timestamp | nullable |
| `lastContactedAt` | timestamp | nullable |
| `followupNote` | text | nullable |
| `lostReason` | text | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |
| [`levels`](#levels) | `levelId` *(nullable)* | `défaut` |

**Référencée par** : [`inscriptions`](#inscriptions)

<a id="prospects"></a>

### `prospects`

Modèle Prisma : `Prospect` · `prospect.prisma`

> A Prospect is the PARENT/lead captured at step 1 of an inscription:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `firstName` | text | — |
| `lastName` | text | — |
| `phone` | text | nullable |
| `email` | text | nullable |
| `address` | text | nullable |
| `source` | text | — |
| `sourceDetail` | text | nullable |
| `parentId` | text | FK → `parents`, nullable |
| `note` | text | nullable |
| `archivedAt` | timestamp | nullable |
| `archiveReason` | text | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + parentId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`parents`](#parents) | `parentId` *(nullable)* | `SetNull` |

**Référencée par** : [`inscriptions`](#inscriptions) · [`prospect_students`](#prospect_students)

<a id="prospect_students"></a>

### `prospect_students`

Modèle Prisma : `ProspectStudent` · `prospect.prisma`

> A student captured within a prospect (the family admission file), BEFORE any inscription.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `prospectId` | text | FK → `prospects` |
| `firstName` | text | — |
| `lastName` | text | — |
| `firstNameAr` | text | nullable |
| `lastNameAr` | text | nullable |
| `gender` | text | nullable |
| `dateOfBirth` | timestamp | nullable |
| `birthPlace` | text | nullable |
| `masarCode` | text | nullable |
| `academicYearId` | text | FK → `academic_years` |
| `levelId` | text | FK → `levels` |
| `admissionResult` | text | — |
| `inscriptionId` | text | FK → `inscriptions`, unique, nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`prospects`](#prospects) | `prospectId` | `Cascade` |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `défaut` |
| [`inscriptions`](#inscriptions) | `inscriptionId` *(nullable)* | `SetNull` |

**Référencée par** : [`test_attempts`](#test_attempts)

<a id="test_templates"></a>

### `test_templates`

Modèle Prisma : `TestTemplate` · `admission.prisma`

> A quiz template for a niveau (managed in "Gestion des tests").

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `levelId` | text | FK → `levels` |
| `title` | text | — |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + levelId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `Cascade` |

**Référencée par** : [`test_questions`](#test_questions) · [`test_attempts`](#test_attempts)

<a id="test_questions"></a>

### `test_questions`

Modèle Prisma : `TestQuestion` · `admission.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `templateId` | text | FK → `test_templates` |
| `text` | text | — |
| `note` | text | nullable |
| `points` | float | — |
| `order` | int | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`test_templates`](#test_templates) | `templateId` | `Cascade` |

**Référencée par** : [`test_options`](#test_options) · [`test_answers`](#test_answers)

<a id="test_options"></a>

### `test_options`

Modèle Prisma : `TestOption` · `admission.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `questionId` | text | FK → `test_questions` |
| `text` | text | — |
| `isCorrect` | bool | — |
| `order` | int | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`test_questions`](#test_questions) | `questionId` | `Cascade` |

<a id="test_attempts"></a>

### `test_attempts`

Modèle Prisma : `TestAttempt` · `admission.prisma`

> The applicant's attempt at a niveau's test, created automatically when an inscription is saved (if the niveau has an active template).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `inscriptionId` | text | FK → `inscriptions`, nullable |
| `prospectStudentId` | text | FK → `prospect_students`, nullable |
| `templateId` | text | FK → `test_templates` |
| `token` | text | unique |
| `status` | text | — |
| `score` | float | nullable |
| `maxScore` | float | nullable |
| `scorePercent` | float | nullable |
| `submittedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`inscriptions`](#inscriptions) | `inscriptionId` *(nullable)* | `Cascade` |
| [`prospect_students`](#prospect_students) | `prospectStudentId` *(nullable)* | `Cascade` |
| [`test_templates`](#test_templates) | `templateId` | `Cascade` |

**Référencée par** : [`test_answers`](#test_answers)

<a id="test_answers"></a>

### `test_answers`

Modèle Prisma : `TestAnswer` · `admission.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `attemptId` | text | FK → `test_attempts` |
| `questionId` | text | FK → `test_questions` |
| `selectedOptionIds` | text | — |
| `awardedPoints` | float | — |
| `createdAt` | timestamp | — |

**Unicité** : `attemptId + questionId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`test_attempts`](#test_attempts) | `attemptId` | `Cascade` |
| [`test_questions`](#test_questions) | `questionId` | `Cascade` |

---

<a id="inscription-scolarite"></a>

## Inscription & scolarité

Le dossier d'inscription — ce que la finance facture — puis l'enrôlement de l'élève dans une classe, et la décision de fin d'année.

```mermaid
erDiagram
  students ||--o{ enrollments : "studentId"
  classes |o--o{ enrollments : "classId"
  inscriptions |o--o{ test_attempts : "inscriptionId"
  inscriptions ||--|| factures : "inscriptionId"
  inscriptions ||--o{ echeances : "inscriptionId"
  inscriptions ||--o{ encaissements : "inscriptionId"
  inscriptions ||--o{ inscription_documents : "inscriptionId"
  students ||--o{ end_of_year_decisions : "studentId"
  inscriptions |o--o| end_of_year_decisions : "inscriptionId"
  end_of_year_decisions ||--o{ student_exit_documents : "decisionId"
  document_types ||--o{ student_exit_documents : "documentTypeId"
  preinscriptions |o--o| inscriptions : "preinscriptionId"
  prospects |o--o{ inscriptions : "prospectId"
  students |o--o{ inscriptions : "studentId"
  enrollments |o--o| inscriptions : "enrollmentId"
  inscriptions ||--o{ inscription_discounts : "inscriptionId"
  discounts |o--o{ inscription_discounts : "discountId"
  services |o--o{ inscription_discounts : "serviceId"
  inscriptions ||--o{ inscription_services : "inscriptionId"
  services ||--o{ inscription_services : "serviceId"
  inscriptions |o--o| prospect_students : "inscriptionId"
```

<a id="inscriptions"></a>

### `inscriptions`

Modèle Prisma : `Inscription` · `inscription.prisma`

> An Inscription is an admission request that waits "en attente de validation".

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `academicYearId` | text | FK → `academic_years` |
| `levelId` | text | FK → `levels` |
| `type` | text | — |
| `firstName` | text | — |
| `lastName` | text | — |
| `firstNameAr` | text | nullable |
| `lastNameAr` | text | nullable |
| `dateOfBirth` | timestamp | nullable |
| `birthPlace` | text | nullable |
| `gender` | text | nullable |
| `masarCode` | text | nullable |
| `matricule` | text | nullable |
| `previousSchool` | text | nullable |
| `frenchLanguage` | bool | — |
| `address` | text | nullable |
| `inscriptionDate` | timestamp | nullable |
| `entryDate` | timestamp | nullable |
| `contactName` | text | nullable |
| `contactPhone` | text | nullable |
| `contactEmail` | text | nullable |
| `notes` | text | nullable |
| `status` | text | — |
| `admissionResult` | text | nullable |
| `directionDecision` | text | nullable |
| `rejectionReason` | text | nullable |
| `preinscriptionId` | text | FK → `preinscriptions`, unique, nullable |
| `prospectId` | text | FK → `prospects`, nullable |
| `guardianRelationship` | text | nullable |
| `studentId` | text | FK → `students`, nullable |
| `enrollmentId` | text | FK → `enrollments`, unique, nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `studentId + academicYearId` · `schoolId + matricule`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `défaut` |
| [`preinscriptions`](#preinscriptions) | `preinscriptionId` *(nullable)* | `SetNull` |
| [`prospects`](#prospects) | `prospectId` *(nullable)* | `SetNull` |
| [`students`](#students) | `studentId` *(nullable)* | `SetNull` |
| [`enrollments`](#enrollments) | `enrollmentId` *(nullable)* | `SetNull` |

**Référencée par** : [`test_attempts`](#test_attempts) · [`factures`](#factures) · [`echeances`](#echeances) · [`encaissements`](#encaissements) · [`inscription_documents`](#inscription_documents) · [`end_of_year_decisions`](#end_of_year_decisions) · [`inscription_discounts`](#inscription_discounts) · [`inscription_services`](#inscription_services) · [`prospect_students`](#prospect_students)

<a id="inscription_services"></a>

### `inscription_services`

Modèle Prisma : `InscriptionService` · `inscription.prisma`

> A service selected for an inscription (the basket the facture is built from).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `inscriptionId` | text | FK → `inscriptions` |
| `serviceId` | text | FK → `services` |
| `obligatoire` | bool | — |
| `createdAt` | timestamp | — |

**Unicité** : `inscriptionId + serviceId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`inscriptions`](#inscriptions) | `inscriptionId` | `Cascade` |
| [`services`](#services) | `serviceId` | `Cascade` |

<a id="inscription_discounts"></a>

### `inscription_discounts`

Modèle Prisma : `InscriptionDiscount` · `inscription.prisma`

> A remise granted to a dossier.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `inscriptionId` | text | FK → `inscriptions` |
| `discountId` | text | FK → `discounts`, nullable |
| `serviceId` | text | FK → `services`, nullable |
| `label` | text | — |
| `type` | text | — |
| `value` | decimal | — |
| `tier` | text | — |
| `note` | text | nullable |
| `recurrence` | text | — |
| `startPeriod` | timestamp | nullable |
| `endPeriod` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `inscriptionId + discountId + serviceId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`inscriptions`](#inscriptions) | `inscriptionId` | `Cascade` |
| [`discounts`](#discounts) | `discountId` *(nullable)* | `SetNull` |
| [`services`](#services) | `serviceId` *(nullable)* | `Cascade` |

<a id="enrollments"></a>

### `enrollments`

Modèle Prisma : `Enrollment` · `academics.prisma`

> An enrollment registers a student into a NIVEAU for an année scolaire.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `studentId` | text | FK → `students` |
| `levelId` | text | FK → `levels` |
| `classId` | text | FK → `classes`, nullable |
| `academicYearId` | text | FK → `academic_years` |
| `status` | text | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `studentId + levelId + academicYearId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`students`](#students) | `studentId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `défaut` |
| [`classes`](#classes) | `classId` *(nullable)* | `SetNull` |
| [`academic_years`](#academic_years) | `academicYearId` | `Cascade` |

**Référencée par** : [`inscriptions`](#inscriptions)

<a id="end_of_year_decisions"></a>

### `end_of_year_decisions`

Modèle Prisma : `EndOfYearDecision` · `end-of-year.prisma`

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `studentId` | text | FK → `students` |
| `fromYearId` | text | FK → `academic_years` |
| `toYearId` | text | FK → `academic_years`, nullable |
| `decision` | text | — |
| `motif` | text | nullable |
| `inscriptionId` | text | FK → `inscriptions`, unique, nullable |
| `decidedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `studentId + fromYearId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`students`](#students) | `studentId` | `Cascade` |
| [`academic_years`](#academic_years) | `fromYearId` | `Cascade` |
| [`academic_years`](#academic_years) | `toYearId` *(nullable)* | `SetNull` |
| [`inscriptions`](#inscriptions) | `inscriptionId` *(nullable)* | `SetNull` |

**Référencée par** : [`student_exit_documents`](#student_exit_documents)

<a id="student_exit_documents"></a>

### `student_exit_documents`

Modèle Prisma : `StudentExitDocument` · `end-of-year.prisma`

> An exit document handed over to a leaving student (départ).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `decisionId` | text | FK → `end_of_year_decisions` |
| `documentTypeId` | text | FK → `document_types` |
| `handedOver` | bool | — |
| `objectKey` | text | nullable |
| `fileName` | text | nullable |
| `handedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |

**Unicité** : `decisionId + documentTypeId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`end_of_year_decisions`](#end_of_year_decisions) | `decisionId` | `Cascade` |
| [`document_types`](#document_types) | `documentTypeId` | `Cascade` |

---

<a id="tarification"></a>

## Tarification

Le catalogue financier de l'école : les services facturables, leur prix par niveau, la scolarité mensuelle du niveau, et les remises avec leur motif.

```mermaid
erDiagram
  services |o--o{ facture_lines : "serviceId"
  services |o--o{ echeance_lines : "serviceId"
  services ||--o{ grille_tarifs : "serviceId"
  discount_reasons |o--o{ discounts : "reasonId"
  services |o--o{ discounts : "defaultServiceId"
  discounts |o--o{ inscription_discounts : "discountId"
  services |o--o{ inscription_discounts : "serviceId"
  services ||--o{ inscription_services : "serviceId"
  level_tuitions {
    text id
  }
```

<a id="services"></a>

### `services`

Modèle Prisma : `Service` · `finance.prisma`

> Tab 1 — a service the school charges for (Frais inscription, Scolarité, Transport, Cantine, Fourniture…).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `name` | text | — |
| `description` | text | nullable |
| `frequency` | text | — |
| `discountPolicy` | text | — |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + name`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`facture_lines`](#facture_lines) · [`echeance_lines`](#echeance_lines) · [`grille_tarifs`](#grille_tarifs) · [`discounts`](#discounts) · [`inscription_discounts`](#inscription_discounts) · [`inscription_services`](#inscription_services)

<a id="grille_tarifs"></a>

### `grille_tarifs`

Modèle Prisma : `GrilleTarif` · `finance.prisma`

> Tab 2 — Grille tarifaire:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `serviceId` | text | FK → `services` |
| `levelId` | text | FK → `levels` |
| `price` | decimal | — |
| `obligatoire` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `serviceId + levelId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`services`](#services) | `serviceId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `Cascade` |

<a id="level_tuitions"></a>

### `level_tuitions`

Modèle Prisma : `LevelTuition` · `finance.prisma`

> Tab 2 (bis) — Scolarité mensuelle (frais mensuel d'étude) per (école, niveau).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `levelId` | text | FK → `levels` |
| `amount` | decimal | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + levelId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`levels`](#levels) | `levelId` | `Cascade` |

<a id="discounts"></a>

### `discounts`

Modèle Prisma : `Discount` · `finance.prisma`

> Tab 3 — Remises:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `name` | text | — |
| `type` | text | — |
| `value` | decimal | — |
| `tier` | text | — |
| `defaultRecurrence` | text | — |
| `defaultServiceId` | text | FK → `services`, nullable |
| `reasonId` | text | FK → `discount_reasons`, nullable |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`discount_reasons`](#discount_reasons) | `reasonId` *(nullable)* | `SetNull` |
| [`services`](#services) | `defaultServiceId` *(nullable)* | `Restrict` |

**Référencée par** : [`inscription_discounts`](#inscription_discounts)

<a id="discount_reasons"></a>

### `discount_reasons`

Modèle Prisma : `DiscountReason` · `finance.prisma`

> Tab 4 — Motif des Remises:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `name` | text | — |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + name`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`discounts`](#discounts)

---

<a id="facturation-encaissement"></a>

## Facturation & encaissement

Deux flux d'argent séparés : la facture d'inscription (réglée par des paiements) et l'échéancier mensuel (réglé par des encaissements, alloués mois par mois).

```mermaid
erDiagram
  inscriptions ||--|| factures : "inscriptionId"
  factures ||--o{ facture_lines : "factureId"
  services |o--o{ facture_lines : "serviceId"
  factures ||--o{ payments : "factureId"
  inscriptions ||--o{ echeances : "inscriptionId"
  echeances ||--o{ echeance_lines : "echeanceId"
  services |o--o{ echeance_lines : "serviceId"
  inscriptions ||--o{ encaissements : "inscriptionId"
  encaissements ||--o{ echeance_allocations : "encaissementId"
  echeances ||--o{ echeance_allocations : "echeanceId"
  factures ||--|| receipts : "factureId"
  document_sequences {
    text id
  }
```

<a id="factures"></a>

### `factures`

Modèle Prisma : `Facture` · `billing.prisma`

> A Facture is the "commande" raised for a validated inscription.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `inscriptionId` | text | FK → `inscriptions`, unique |
| `number` | text | — |
| `totalAmount` | decimal | — |
| `paidAmount` | decimal | — |
| `status` | text | — |
| `signedAt` | timestamp | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + number`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`inscriptions`](#inscriptions) | `inscriptionId` | `Cascade` |

**Référencée par** : [`facture_lines`](#facture_lines) · [`payments`](#payments) · [`receipts`](#receipts)

<a id="facture_lines"></a>

### `facture_lines`

Modèle Prisma : `FactureLine` · `billing.prisma`

> One billed service on a facture.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `factureId` | text | FK → `factures` |
| `serviceId` | text | FK → `services`, nullable |
| `label` | text | — |
| `amount` | decimal | — |
| `obligatoire` | bool | — |
| `period` | timestamp | nullable |

| Référence | Via | On delete |
| --- | --- | --- |
| [`factures`](#factures) | `factureId` | `Cascade` |
| [`services`](#services) | `serviceId` *(nullable)* | `SetNull` |

<a id="payments"></a>

### `payments`

Modèle Prisma : `Payment` · `billing.prisma`

> A payment (installment) recorded against a facture.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `factureId` | text | FK → `factures` |
| `amount` | decimal | — |
| `method` | text | — |
| `reference` | text | nullable |
| `paidAt` | timestamp | — |
| `note` | text | nullable |
| `createdAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`factures`](#factures) | `factureId` | `Cascade` |

<a id="receipts"></a>

### `receipts`

Modèle Prisma : `Receipt` · `billing.prisma`

> A Reçu issued once the facture is fully paid and signed.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `factureId` | text | FK → `factures`, unique |
| `number` | text | — |
| `amount` | decimal | — |
| `issuedAt` | timestamp | — |
| `createdAt` | timestamp | — |

**Unicité** : `schoolId + number`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`factures`](#factures) | `factureId` | `Cascade` |

<a id="echeances"></a>

### `echeances`

Modèle Prisma : `Echeance` · `billing.prisma`

> One month of scolarité owed by an inscription.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `inscriptionId` | text | FK → `inscriptions` |
| `period` | timestamp | — |
| `kind` | text | — |
| `label` | text | — |
| `amount` | decimal | — |
| `paidAmount` | decimal | — |
| `status` | text | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `inscriptionId + period + kind`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`inscriptions`](#inscriptions) | `inscriptionId` | `Cascade` |

**Référencée par** : [`echeance_lines`](#echeance_lines) · [`echeance_allocations`](#echeance_allocations)

<a id="echeance_lines"></a>

### `echeance_lines`

Modèle Prisma : `EcheanceLine` · `billing.prisma`

> What a month is made of:

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `echeanceId` | text | FK → `echeances` |
| `serviceId` | text | FK → `services`, nullable |
| `label` | text | — |
| `amount` | decimal | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`echeances`](#echeances) | `echeanceId` | `Cascade` |
| [`services`](#services) | `serviceId` *(nullable)* | `SetNull` |

<a id="echeance_allocations"></a>

### `echeance_allocations`

Modèle Prisma : `EcheanceAllocation` · `billing.prisma`

> How much of an encaissement went to which month.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `encaissementId` | text | FK → `encaissements` |
| `echeanceId` | text | FK → `echeances` |
| `amount` | decimal | — |

**Unicité** : `encaissementId + echeanceId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`encaissements`](#encaissements) | `encaissementId` | `Cascade` |
| [`echeances`](#echeances) | `echeanceId` | `Cascade` |

<a id="encaissements"></a>

### `encaissements`

Modèle Prisma : `Encaissement` · `billing.prisma`

> A cash movement for the scolarité — what the clerk records in Encaissements.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `inscriptionId` | text | FK → `inscriptions` |
| `number` | text | — |
| `amount` | decimal | — |
| `method` | text | — |
| `reference` | text | nullable |
| `paidAt` | timestamp | — |
| `note` | text | nullable |
| `createdAt` | timestamp | — |
| `familyRef` | text | nullable |

**Unicité** : `schoolId + number`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`inscriptions`](#inscriptions) | `inscriptionId` | `Cascade` |

**Référencée par** : [`echeance_allocations`](#echeance_allocations)

<a id="document_sequences"></a>

### `document_sequences`

Modèle Prisma : `DocumentSequence` · `sequence.prisma`

> A counter per (école, kind, year).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `kind` | text | — |
| `year` | int | — |
| `lastValue` | int | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + kind + year`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

---

<a id="documents-depenses"></a>

## Documents & dépenses

Les pièces demandées au dossier (acte de naissance, photo…) et la comptabilité des dépenses par rubrique.

```mermaid
erDiagram
  inscriptions ||--o{ inscription_documents : "inscriptionId"
  document_types ||--o{ inscription_documents : "documentTypeId"
  document_types ||--o{ student_exit_documents : "documentTypeId"
  expense_rubriques |o--o{ expenses : "rubriqueId"
```

<a id="document_types"></a>

### `document_types`

Modèle Prisma : `DocumentType` · `documents.prisma`

> A configurable document type for an école (e.g.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `name` | text | — |
| `category` | text | — |
| `required` | bool | — |
| `order` | int | — |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + name`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`inscription_documents`](#inscription_documents) · [`student_exit_documents`](#student_exit_documents)

<a id="inscription_documents"></a>

### `inscription_documents`

Modèle Prisma : `InscriptionDocument` · `documents.prisma`

> An uploaded document on an inscription, for a given type.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `inscriptionId` | text | FK → `inscriptions` |
| `documentTypeId` | text | FK → `document_types` |
| `objectKey` | text | — |
| `fileName` | text | — |
| `contentType` | text | nullable |
| `size` | int | nullable |
| `uploadedAt` | timestamp | — |

**Unicité** : `inscriptionId + documentTypeId`

| Référence | Via | On delete |
| --- | --- | --- |
| [`inscriptions`](#inscriptions) | `inscriptionId` | `Cascade` |
| [`document_types`](#document_types) | `documentTypeId` | `Cascade` |

<a id="expense_rubriques"></a>

### `expense_rubriques`

Modèle Prisma : `ExpenseRubrique` · `expense.prisma`

> A rubrique (label) the école adds under a catégorie.

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `category` | text | — |
| `name` | text | — |
| `isActive` | bool | — |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

**Unicité** : `schoolId + category + name`

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |

**Référencée par** : [`expenses`](#expenses)

<a id="expenses"></a>

### `expenses`

Modèle Prisma : `Expense` · `expense.prisma`

> A recorded expense (transaction).

| Colonne | Type | Clés / contraintes |
| --- | --- | --- |
| `id` | text | **PK** |
| `schoolId` | text | FK → `schools` |
| `category` | text | — |
| `rubriqueId` | text | FK → `expense_rubriques`, nullable |
| `rubriqueLabel` | text | nullable |
| `amount` | decimal | — |
| `spentAt` | timestamp | — |
| `method` | text | — |
| `reference` | text | nullable |
| `note` | text | nullable |
| `createdAt` | timestamp | — |
| `updatedAt` | timestamp | — |

| Référence | Via | On delete |
| --- | --- | --- |
| [`schools`](#schools) | `schoolId` | `Cascade` |
| [`expense_rubriques`](#expense_rubriques) | `rubriqueId` *(nullable)* | `SetNull` |

---

<a id="annexe"></a>

## Annexe — toutes les relations

Les 106 clés étrangères du schéma : 76 `Cascade`, 20 `SetNull`, 1 `Restrict`, 9 par défaut.

| Table | Colonne | Référence | On delete |
| --- | --- | --- | --- |
| `academic_years` | `schoolId` | `schools` | `Cascade` |
| `bank_accounts` | `schoolId` | `schools` | `Cascade` |
| `classes` | `academicYearId` | `academic_years` | `Cascade` |
| `classes` | `levelId` | `levels` | `défaut` |
| `classes` | `schoolId` | `schools` | `Cascade` |
| `classes` | `siteId` *(nullable)* | `sites` | `défaut` |
| `discount_reasons` | `schoolId` | `schools` | `Cascade` |
| `discounts` | `defaultServiceId` *(nullable)* | `services` | `Restrict` |
| `discounts` | `reasonId` *(nullable)* | `discount_reasons` | `SetNull` |
| `discounts` | `schoolId` | `schools` | `Cascade` |
| `document_sequences` | `schoolId` | `schools` | `Cascade` |
| `document_types` | `schoolId` | `schools` | `Cascade` |
| `echeance_allocations` | `echeanceId` | `echeances` | `Cascade` |
| `echeance_allocations` | `encaissementId` | `encaissements` | `Cascade` |
| `echeance_lines` | `echeanceId` | `echeances` | `Cascade` |
| `echeance_lines` | `serviceId` *(nullable)* | `services` | `SetNull` |
| `echeances` | `inscriptionId` | `inscriptions` | `Cascade` |
| `echeances` | `schoolId` | `schools` | `Cascade` |
| `employees` | `schoolId` | `schools` | `Cascade` |
| `encaissements` | `inscriptionId` | `inscriptions` | `Cascade` |
| `encaissements` | `schoolId` | `schools` | `Cascade` |
| `end_of_year_decisions` | `fromYearId` | `academic_years` | `Cascade` |
| `end_of_year_decisions` | `inscriptionId` *(nullable)* | `inscriptions` | `SetNull` |
| `end_of_year_decisions` | `schoolId` | `schools` | `Cascade` |
| `end_of_year_decisions` | `studentId` | `students` | `Cascade` |
| `end_of_year_decisions` | `toYearId` *(nullable)* | `academic_years` | `SetNull` |
| `enrollment_objectives` | `academicYearId` | `academic_years` | `Cascade` |
| `enrollment_objectives` | `levelId` | `levels` | `défaut` |
| `enrollment_objectives` | `schoolId` | `schools` | `Cascade` |
| `enrollments` | `academicYearId` | `academic_years` | `Cascade` |
| `enrollments` | `classId` *(nullable)* | `classes` | `SetNull` |
| `enrollments` | `levelId` | `levels` | `défaut` |
| `enrollments` | `schoolId` | `schools` | `Cascade` |
| `enrollments` | `studentId` | `students` | `Cascade` |
| `expense_rubriques` | `schoolId` | `schools` | `Cascade` |
| `expenses` | `rubriqueId` *(nullable)* | `expense_rubriques` | `SetNull` |
| `expenses` | `schoolId` | `schools` | `Cascade` |
| `facture_lines` | `factureId` | `factures` | `Cascade` |
| `facture_lines` | `serviceId` *(nullable)* | `services` | `SetNull` |
| `factures` | `inscriptionId` | `inscriptions` | `Cascade` |
| `factures` | `schoolId` | `schools` | `Cascade` |
| `grille_tarifs` | `levelId` | `levels` | `Cascade` |
| `grille_tarifs` | `schoolId` | `schools` | `Cascade` |
| `grille_tarifs` | `serviceId` | `services` | `Cascade` |
| `inscription_discounts` | `discountId` *(nullable)* | `discounts` | `SetNull` |
| `inscription_discounts` | `inscriptionId` | `inscriptions` | `Cascade` |
| `inscription_discounts` | `serviceId` *(nullable)* | `services` | `Cascade` |
| `inscription_documents` | `documentTypeId` | `document_types` | `Cascade` |
| `inscription_documents` | `inscriptionId` | `inscriptions` | `Cascade` |
| `inscription_services` | `inscriptionId` | `inscriptions` | `Cascade` |
| `inscription_services` | `serviceId` | `services` | `Cascade` |
| `inscriptions` | `academicYearId` | `academic_years` | `Cascade` |
| `inscriptions` | `enrollmentId` *(nullable)* | `enrollments` | `SetNull` |
| `inscriptions` | `levelId` | `levels` | `défaut` |
| `inscriptions` | `preinscriptionId` *(nullable)* | `preinscriptions` | `SetNull` |
| `inscriptions` | `prospectId` *(nullable)* | `prospects` | `SetNull` |
| `inscriptions` | `schoolId` | `schools` | `Cascade` |
| `inscriptions` | `studentId` *(nullable)* | `students` | `SetNull` |
| `level_tuitions` | `levelId` | `levels` | `Cascade` |
| `level_tuitions` | `schoolId` | `schools` | `Cascade` |
| `levels` | `nextLevelId` *(nullable)* | `levels` | `SetNull` |
| `parents` | `schoolId` *(nullable)* | `schools` | `SetNull` |
| `parents` | `userId` *(nullable)* | `users` | `Cascade` |
| `payments` | `factureId` | `factures` | `Cascade` |
| `period_template_slots` | `templateId` | `period_templates` | `Cascade` |
| `period_templates` | `schoolId` | `schools` | `Cascade` |
| `periods` | `academicYearId` | `academic_years` | `Cascade` |
| `preinscriptions` | `academicYearId` | `academic_years` | `Cascade` |
| `preinscriptions` | `levelId` *(nullable)* | `levels` | `défaut` |
| `preinscriptions` | `schoolId` | `schools` | `Cascade` |
| `prospect_students` | `academicYearId` | `academic_years` | `Cascade` |
| `prospect_students` | `inscriptionId` *(nullable)* | `inscriptions` | `SetNull` |
| `prospect_students` | `levelId` | `levels` | `défaut` |
| `prospect_students` | `prospectId` | `prospects` | `Cascade` |
| `prospects` | `parentId` *(nullable)* | `parents` | `SetNull` |
| `prospects` | `schoolId` | `schools` | `Cascade` |
| `receipts` | `factureId` | `factures` | `Cascade` |
| `receipts` | `schoolId` | `schools` | `Cascade` |
| `role_permissions` | `roleId` | `roles` | `Cascade` |
| `role_permissions` | `schoolId` | `schools` | `Cascade` |
| `rooms` | `schoolId` | `schools` | `Cascade` |
| `rooms` | `siteId` *(nullable)* | `sites` | `SetNull` |
| `schools` | `groupId` | `groups` | `Cascade` |
| `services` | `schoolId` | `schools` | `Cascade` |
| `sites` | `schoolId` | `schools` | `Cascade` |
| `student_exit_documents` | `decisionId` | `end_of_year_decisions` | `Cascade` |
| `student_exit_documents` | `documentTypeId` | `document_types` | `Cascade` |
| `student_guardians` | `parentId` | `parents` | `Cascade` |
| `student_guardians` | `studentId` | `students` | `Cascade` |
| `students` | `parentId` *(nullable)* | `parents` | `SetNull` |
| `students` | `schoolId` | `schools` | `Cascade` |
| `test_answers` | `attemptId` | `test_attempts` | `Cascade` |
| `test_answers` | `questionId` | `test_questions` | `Cascade` |
| `test_attempts` | `inscriptionId` *(nullable)* | `inscriptions` | `Cascade` |
| `test_attempts` | `prospectStudentId` *(nullable)* | `prospect_students` | `Cascade` |
| `test_attempts` | `templateId` | `test_templates` | `Cascade` |
| `test_options` | `questionId` | `test_questions` | `Cascade` |
| `test_questions` | `templateId` | `test_templates` | `Cascade` |
| `test_templates` | `levelId` | `levels` | `Cascade` |
| `test_templates` | `schoolId` | `schools` | `Cascade` |
| `user_schools` | `role` | `roles` | `défaut` |
| `user_schools` | `schoolId` | `schools` | `Cascade` |
| `user_schools` | `userId` | `users` | `Cascade` |
| `users` | `employeeId` *(nullable)* | `employees` | `SetNull` |
| `users` | `role` | `roles` | `défaut` |
| `users` | `schoolId` *(nullable)* | `schools` | `SetNull` |
