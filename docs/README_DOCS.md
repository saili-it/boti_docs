# Boti School Management Platform — Documentation Index

This folder contains the complete specification and design documentation for the Boti school management platform.

## 📚 Documentation Files

### Core Specifications
- **cahier_des_charges_Boti.md** — Complete functional and technical specification (in French)
- **platform_resume_and_clone_guide.md** — Platform overview, architecture signals, and rebuild guide based on live platform exploration

### Domain & Business Logic
- **metier_decisions.md** — Key business decisions, priorities, and build order
- **modules_deep_dive_Boti.md** — Deep dive into each module: purpose, workflows, connections
- **utilisateurs_roles_Boti.md** — User types, roles, and permissions matrix

### Architecture & Data Model
- **tables_relations_Boti.md** — The database **as implemented**: 52 tables, 106 foreign keys, ER diagrams per domain, columns, unique constraints and `ON DELETE` behaviour (generated from `packages/core/prisma/schema/*.prisma`)
- **schema_Boti.md** — Functional schema and entity relationships (the target model, independent of the code)
- **schema_Boti_Admin.md** — Admin portal structure and navigation map
- **niveaux_classes_groupes_Boti.md** — Explanation of levels, classes, and groups (in French)

### Feature Documentation
- **fonctionnalites_descriptions_Boti.md** — Complete feature descriptions by module
- **fonctionnalites_modules_Boti.md** — Feature list by module
- **communication_deep_dive_Boti.md** — Deep dive into the Communication module

### Code Quality
- **code_review_findings_Boti.md** — Plain-language report of the 46 problems found in the code (AI review, 2026-07-19), with examples and fixes, ranked by severity

### Module Specifications
- **modules_Boti.md** — Top-level modules and navigation structure
- **modules/module_01_foundation.md** — Foundation module specification

---

## 🎯 Quick Start

1. **Understanding the System** → Start with `modules_deep_dive_Boti.md`
2. **Building Data Model** → Read `schema_Boti.md` and `niveaux_classes_groupes_Boti.md`
3. **Permission System** → Check `utilisateurs_roles_Boti.md`
4. **Feature Details** → Browse `fonctionnalites_descriptions_Boti.md`
5. **Technical Setup** → See `platform_resume_and_clone_guide.md`

---

## 🔑 Key Concepts

- **Two-tier architecture**: Web portal (staff) + Mobile app (parents/students)
- **Scoping**: Everything is scoped by **school + academic year**
- **Inscription vs Affectation**: Two separate steps for student enrollment
- **Validation Pattern**: Teacher creates → Admin validates → Parent sees (reused pattern across modules)
- **Dashboard Queues**: Work surfaced as task queues with counters

---

Generated: 2026-06-20
