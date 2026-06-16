# Boti.education — Platform Résumé & Clone/Rebuild Guide

> Source: read-only exploration of `https://boti.education/p/jeancocteau/admin/`
> (authorized account, role: *Encadrant/Admin*). 112 routes discovered, 100 list/index
> pages captured. **No data was created, edited, or deleted** — navigation was GET-only,
> no forms submitted (except login), no action buttons clicked.
> Personal data (student/parent names, message bodies) is intentionally **excluded**; only
> structure, fields, and workflows are documented.

---

## 1. What Boti is

Boti is a **multi-tenant school-management SaaS** (web + mobile) for K-12 establishments
(préscolaire → lycée). Each school is a tenant reached at `/p/<school-slug>/...`. It digitizes
the full operational lifecycle of a school: communication with families, academic tracking,
admissions, transport, finance, HR, and configuration.

**Tenant URL pattern**
```
/p/{school}/login                 → tenant login
/p/{school}/admin/...             → back-office (this exploration)
/p/{school}/help                  → help
```
There is also a parent/teacher **mobile app** (the dashboard repeatedly references "parents who
haven't installed the application").

---

## 2. Architecture signals (for the rebuild)

| Signal | Observation |
|---|---|
| **Multi-tenancy** | Path-based: `/p/{school}/`. A tenant has multiple **sites/bâtiments** (`etablissements`). |
| **Auth** | Classic form POST: fields `login`, `password`, hidden `cf_token` (CSRF) + `op`. Server-rendered session, not a token SPA. |
| **Rendering** | Server-rendered MVC (PHP/CakePHP-style routing: `controller/action/id`). Menus are HTML; some grids load via AJAX. |
| **Audit** | Built-in: `admin/actions` (Journal actions: USER / ACTION / DATE) and `admin/connexions` (login log w/ device, browser, source). |
| **i18n** | French UI + Arabic + "Massar" integration (Moroccan national student system → export notes/codes Massar). |
| **Scale (this tenant)** | 1283 families, 374 students assigned to transport, 185 subjects, 26 levels, 12 vehicles. |

---

## 3. Navigation map — 9 top-level modules

```
Tableau de bord (Dashboard)
Communication
Scolarité (Academics)
Suivi et rapports (Tracking & reports)
Suivi des inscriptions (Admissions)
Transport
Gestion financière (Finance)
Autres modules (Other: wallet, shop, RC, infirmerie, tâches…)
Paramétrage (Settings)
```

### Dashboard (`/admin/`)
A "to-validate" work queue + activity feed. Validation tabs:
Messages non lus · Devoirs à valider · Ressources à valider · Albums à valider ·
Demandes non traitées · Absences à valider · Disciplines à valider · Evaluations à valider ·
Objets perdus à valider. Plus: internal notes, latest tasks, absence warnings.

→ **Key pattern: a moderation/approval workflow.** Teachers/parents submit content; admins validate.

---

## 4. Module-by-module (data model = list columns)

### 4.1 Communication
| Route | Purpose | Fields (columns) |
|---|---|---|
| `contents` | News/posts | Titre, Date, Vues, Engagement |
| `contents/events` | Event calendar | Titre, Cible, Date, Vues, Participants |
| `contents/homeworks` | Homework & extensions | Titre, Cible, Détails, Date remise, Documents, Vues, Remises |
| `contents/ressources` | Teaching resources | Classes/Niveaux, Enseignant, Matière, Date pub, Documents, Vues, Partagé par |
| `contents/albums` | Media gallery | Album, Date partage, Photos, Partagé avec, Vues |
| `cahier_transmission` | Daily log book (préscolaire) | (rubriques + indicateurs configurable) |
| `lostitems` | Lost & found | — |
| `messages` | Messaging w/ families | tab: Administration |
| `chats/teachers` | Teacher messaging | — |
| `helpdesk` | Requests & complaints | Demande, Élève, Classe, Collaborateur, Date ouverture, Responsable, État, Date fin |
| `contents/internal_notes` | Internal notes | Titre, Date, Vues, Engagement |
| `contents/sms` / `sms` | SMS dispatch + log | Élève, GSM, Parent notifié, Raison, Date, Détails |

Common metric pattern across all content: **Vues + Engagement tracking** (who saw/opened it).

### 4.2 Scolarité (Academics)
| Route | Purpose | Fields |
|---|---|---|
| `absences` | Absences & discipline | — |
| `evaluations` | Grades by Unit/Subject | UNITÉ/MATIÈRE |
| `evaluations/examens_temporaire` | Exams to validate | Examen, Classe, Type, Semestre, Enseignant, Date |
| `eleves` | Student base | — |
| `cours` | Timetable | — |
| `quiz` | Educational games | — |
| `competences/comp_evaluation` | Competency evaluation | Titre, Classe, Date, Compétences, État |
| `learn` | Learning grid | — |
| `enseignants` | Teachers | Enseignant, GSM, Classes, Matières |
| `encadrants` | Supervisors | Encadrant, GSM, Unités, Niveaux, Sites |
| `parents` | Families | Nom, Compte, GSM, Email, Enfants |
| `classes` | Classes | — |

### 4.3 Suivi & rapports (Tracking)
- `suivi_scolaire` — per-class academic follow-up matrix (CP BLUE, CP RED … CE6 BLUE — color-coded class sections, with "x / 22" completion counters).
- `dashboard-pedagogique` — pedagogical report by cycle/level (Préscolaire→Lycée).
- `suivi_scolaire/cahier_journal` — teacher journal.
- `absence` (evolution), `disciplineactions`, `evaluations/impression` (print bulletins/transcripts).
- HR tracking: `rh/absences`, `rh/pointage` (clock-in: Collaborateur, Date, Heure, Action), `mgmt_team_comptences/evaluations` (staff appraisal).
- System: `connexions`, `notifs`, `actions` (audit), `sms`, `export_excel/eleves`.

### 4.4 Admissions (`inscriptions`)
| Route | Purpose | Fields |
|---|---|---|
| `inscriptions` | Enrollment tracking | Matricule, Élève, Niveau, Classe, Ancien établissement, Date entrée, Date inscription, Date saisie, État, Commentaire |
| `inscriptions/request_inscriptions` | New enroll requests | Nom, Site, Niveau, Adresse, Contact, Date demande |
| `inscriptions/request_reinscriptions` | Re-enroll requests | Élève, Niveau, Papa, Maman, Date naissance, Date demande |
| `inscriptions/rapports` | Reports by cycle/level | — |
| `departs/requests` | Departures | Élève, Niveau, Classe, Motif, Date, Par |
| `crm` | Prospect CRM | Prospect, Enfants, Dernière action, État, Source, Date d'ajout, Par |

→ **Funnel: CRM prospect → inscription request → validated enrollment → (re-inscription | départ).**

### 4.5 Transport (`picks`)
- Overview: 12 véhicules, 12 trajets, 23 voyages, 374 élèves affectés.
- `picks/borne` (kiosk), `picks/notifications` (Nature, Message, Élève, Parent), `picks/suivi_scolaire` (trip log: Action, Date, Trajet, Élèves, Chauffeur/Assistant).

### 4.6 Finance (`encaissements` / `depenses`)
| Route | Purpose | Fields |
|---|---|---|
| `encaissements` | Receipts/payments in | — |
| `encaissements/avoirs` | Credit notes | — |
| `encaissements/recouvrements` | Debt recovery | Action, Élève, Parent, Collaborateur, Résultat, Date, Remarque |
| `encaissements/rapport_financiers` | Financial reports | — |
| `encaissements/discount_requests` | Discount requests | — |
| `depenses` | Expenses | Dépense, Rubrique, Montant, Promotion, Date saisie, Date paiement, Fichiers, Prestataire, Mode paiement |
| `rh/vacations` | Teacher vacations/pay | Séance, Professeur, Mode paiement, Classe, Durée, État |

### 4.7 Other modules
- `wallet` — Student Wallet (Nom, Type transaction, Status, Montant, Date).
- `shop` — school shop/boutique.
- `rc` — Responsabilité Civile (incidents: Personne, Type, Date, Lieu, État).
- `infirmerie` — nurse log (Référence, Personne, Lieu, Date, Traitement, Retour à, État).
- `taches` / `ti_taches` — task management.
- `categorisations` — student categorization.
- `utilisateurs` (User, GSM, Fonctions) + `archivages` + `rh/collaborateurs` (staff).

### 4.8 Paramétrage (Settings) — the configuration backbone
Pedagogy: `programmation` (subject coefficients incl. Massar mapping), `matieres` (185 subjects),
`unites` (92, w/ Arabic+Massar labels, color, RTL), `niveaux` (26), `salles`, `classe_groupes`,
`unites/disciplines`, `periodes` (cycle/période).
Competencies: `competences` (matrix), `competences/niveaux_maitrise`, plus a parallel staff-competency
set under `mgmt_team_comptences`.
Finance config: `encaissementtypes` (Services / Grille tarifaire / Remises / Motifs), `banques`,
`etablissements` (Établissements / Sites / Comptes bancaires).
Discipline config: `disciplinetypes`, `type_actions_nature`, `cadeaux` (discipline rewards).
Other config: `transmission/rubriques`+`indicateurs`, `profiling` (questionnaires),
`type_suivi/particularite`+`rapports`, `settings/documents` (Documents/Autorisations),
`helpdesk/demandes-reclamations`, `depart_motifs`, `appreciations_motifs`, `chats_themes`, `holidays`.

---

## 5. Cross-cutting patterns (copy these in the rebuild)

1. **CRUD-grid pattern** — almost every screen is: filter bar → table → row "Actions" (view/edit/delete) → modal/form. Build one generic data-grid component + per-entity config.
2. **Validation/moderation queue** — submitted content sits in a pending state; dashboard surfaces "X à valider". Need a `status` enum (draft/pending/validated/rejected) on most content entities.
3. **Targeting/Cible** — content (events, homework, resources, SMS) targets levels/classes/sections. Need a polymorphic "audience" model (level → class → group → individual).
4. **View & engagement tracking** — every published item tracks Vues + Engagement per recipient. Need a `views`/`reads` join table.
5. **Audit everything** — `actions` + `connexions`. Add a global audit-log middleware.
6. **Multi-site within tenant** — entities scope to one or more `sites`. Carry `site_id` on most tables.
7. **Massar integration** — Moroccan-specific: dual coefficients (internal vs Massar), Massar code per student, note export. Make this a pluggable integration.

---

## 6. Suggested rebuild data model (core entities)

```
School ─< Site ─< Building/Salle
School ─< Niveau ─< Classe ─< ClasseGroupe
Niveau ─< Periode (per cycle)
Eleve ─ belongs to Classe, has Matricule + Massar code, Particularités, Documents
Parent/Famille ─< Eleve   (Compte = app account; GSM, Email)
Collaborateur (staff) ─ Enseignant | Encadrant | other ; has Fonctions (roles), Matricule, accès système
Matiere ─ belongs to Unite (label FR/AR/Massar, coeff interne + coeff Massar)
Evaluation ─ Classe + Matiere + Type + Semestre + Enseignant ; status (à valider/validé)
Competence ─ Rubrique + NiveauMaitrise + Semestre
Content (polymorphic) ─ Event | Homework | Ressource | Album | InternalNote
   └ has Cible (audience), Vues, Engagement, status
Inscription ─ Eleve + Niveau + Classe + état (+ CRM prospect upstream, Départ downstream)
Encaissement / Depense / Avoir / Recouvrement ─ finance ledger
Trajet ─< Voyage ; Eleve ─< affectation ; Vehicule + Chauffeur
AuditAction (user, action, date) ; Connexion (user, site, device, ...)
```

---

## 7. Recommended rebuild stack

- **Backend:** any MVC (the original looks PHP/CakePHP). For a fresh build: Laravel (closest idioms) or NestJS/Django. Multi-tenant via path + `school_id` scoping (or schema-per-tenant).
- **Frontend:** server-rendered + sprinkle, or a SPA (React/Vue) over a REST/GraphQL API. Given the grid-heavy UI, a strong data-table component is the highest-leverage investment.
- **Mobile:** parent/teacher app (Flutter/React Native) consuming the same API — the platform's value depends on parent app adoption.
- **Infra:** per-tenant file storage (documents, photos, albums), SMS gateway, push notifications, Massar export pipeline.

---

## 8. Artifacts produced

- `scraper/out/routes.json` — all 112 routes + labels
- `scraper/out/routes_detail.json` — per-route structure (headings, table columns, filters, tabs, action labels)
- `scraper/out/screens/*.png` — full-page screenshots of every visited route
- `scraper/out/menu_tree.json`, `sitemap.txt`, `_login_fields.json`

> Re-run anytime read-only: `cd scraper && node menu.js && node visit_routes.js`
```
```
