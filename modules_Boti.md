# Boti School – Modules & Submodules

> Legend:
> - ✅ **Confirmed** — seen in the actual UI / URLs you captured.
> - 🔶 **Inferred** — implied by menu labels / context, not yet expanded in the live UI.

---

## Top-level modules (main navigation bar)

```
1. Tableau de bord
2. Communication
3. Scolarité
4. Suivi et rapports
5. Suivi des inscriptions
6. Transport
7. Gestion financière
8. Autres modules
9. Paramétrage
+ User / HR menu (top-right)
```

---

## 1. Tableau de bord (Dashboard) — ✅ Confirmed

Not true submodules — a set of **widgets and tabs (work queues)**:

- **Alerte code Massar** → `/admin/eleves/massar`
- **Tabs (activity queues):**
  - Messages non répondus → `/admin/chats/{id}`
  - Devoirs à valider
  - Ressources à valider
  - Album à valider
  - Demandes non traitées
  - Absences du mois
  - Disciplines du mois
  - Évaluations du mois
  - Objets perdus
- **Note interne** → `/admin/contents/internal_note_view/{id}`
- **Dernières tâches**
- **Avertissement des absences** → `/admin/absences/successives`
- **Connexions sur l'application mobile**
- **Anniversaires** (aujourd'hui / à venir)

---

## 2. Communication — ✅ partly confirmed

- ✅ Messages / Chats (parent–école) → `/admin/chats`
- 🔶 Demandes (requests, e.g. attestations)
- ✅ Notes internes → `/admin/contents/...`
- 🔶 Devoirs (homework — validation)
- 🔶 Ressources pédagogiques (validation)
- 🔶 Albums photo (validation)
- 🔶 Broadcast / diffusion (email / SMS / push)

---

## 3. Scolarité — ✅ module confirmed, submenus reconstructed from URLs

- Élèves (Base d'élèves) → `/admin/eleves`
- Classes / niveaux / groupes → `/admin/classes`
- Enseignants → `/admin/enseignants`
- Encadrants (non-teaching staff) → `/admin/encadrants`
- Familles / Parents → `/admin/parents`
- Matières (subjects) 🔶
- Emploi du temps (timetable) → `/admin/cours`
- Évaluations & notes → `/admin/evaluations`
- Évaluations à valider → `/admin/evaluations/examens_temporaire`
- Absences & discipline → `/admin/absences`
- Compétences → `/admin/competences/comp_evaluation`
- Grille d'apprentissage → `/admin/learn`
- Jeux éducatifs / Quiz → `/admin/quiz`
- Tâches internes → `/admin/ti_taches`

---

## 4. Suivi et rapports — 🔶 Inferred

- Rapports de fréquentation (absences, retards, avertissements)
- Statistiques des résultats (notes, moyennes, taux de réussite)
- Rapports par classe / niveau / matière / enseignant
- Exportations (PDF / Excel)
- Rapports favoris / définitions sauvegardées

---

## 5. Suivi des inscriptions — ✅ URL confirmed

→ `/admin/inscriptions`

- Demandes d'inscription (applications: en attente / acceptée / refusée / en cours)
- Dossiers des élèves (documents, code Massar)
- Promotions (affectation année + classe)
- Frais d'inscription (if coupled with finance) 🔶
- Rapports d'inscription (nombre de demandes, taux de conversion) 🔶

---

## 6. Transport — 🔶 Inferred

- Lignes de transport (routes, horaires)
- Arrêts (stops)
- Élèves transportés (inscriptions transport)
- Personnel de transport (chauffeurs, accompagnateurs)
- Suivi des paiements transport
- Rapports de présence transport

---

## 7. Gestion financière — 🔶 Inferred

- Tarification (frais par niveau / service)
- Facturation (génération des factures)
- Encaissements (paiements: espèces, chèque, virement, en ligne)
- Impayés / relances
- Rapports financiers

---

## 8. Autres modules — partly inferred

- ✅ Objets perdus (lost & found — confirmed via dashboard tab)
- 🔶 Cantine / restauration
- 🔶 Activités parascolaires / clubs
- 🔶 Stock / matériel
- 🔶 Bibliothèque / documentation

---

## 9. Paramétrage — 🔶 Inferred

- Établissement / groupe scolaire
- Années scolaires / périodes
- Utilisateurs et rôles (permissions)
- Matières / coefficients / barèmes
- Modèles de communication (SMS / email / push)
- Intégrations (passerelles de paiement, etc.)

---

## User / HR menu (top-right) — ✅ Confirmed

- Mon Profil → `/admin/utilisateurs/view/{id}`
- Pointage (historique) → `/admin/rh/pointage/history`
- Mon Scan (scan badge/QR) → `/admin/rh/pointage/scan`
- Se déconnecter → `/login?logout`

---

## Accuracy note

Submenus under **Scolarité, Communication, Transport, Finance, Autres modules, and Paramétrage** are reconstructed from URLs and menu labels — the live dropdowns haven't been expanded yet, so their exact internal organization isn't 100% confirmed.

**To confirm:** open one module's dropdown in the real Boti UI and report the submenus that appear; the inferred list for that module can then be replaced with the confirmed structure.
