# Cahier des Charges — Plateforme de Gestion Scolaire « Boti »

> **Document :** Cahier des charges fonctionnel et technique
> **Projet :** Plateforme de gestion scolaire Boti (portail web admin + application mobile)
> **Version :** 1.0
> **Date :** 16 juin 2026
> **Statut :** Pour validation

---

## Table des matières

1. [Contexte et objectifs](#1-contexte-et-objectifs)
2. [Périmètre du projet](#2-périmètre-du-projet)
3. [Acteurs, rôles et permissions](#3-acteurs-rôles-et-permissions)
4. [Architecture fonctionnelle](#4-architecture-fonctionnelle)
5. [Exigences fonctionnelles détaillées par module](#5-exigences-fonctionnelles-détaillées-par-module)
6. [Modèle de données](#6-modèle-de-données)
7. [Workflows transversaux](#7-workflows-transversaux)
8. [Exigences non fonctionnelles](#8-exigences-non-fonctionnelles)
9. [Exigences techniques](#9-exigences-techniques)
10. [Livrables et planning](#10-livrables-et-planning)
11. [Critères d'acceptation](#11-critères-dacceptation)
12. [Annexes](#12-annexes)

---

## 1. Contexte et objectifs

### 1.1 Contexte

Les établissements scolaires (notamment privés, au Maroc — référence au **code Massar**) doivent gérer simultanément la vie académique des élèves, la relation avec les familles, les aspects financiers, le transport et le suivi administratif. Ces activités sont aujourd'hui souvent éclatées entre le papier, WhatsApp, les appels téléphoniques et des tableurs.

**Boti** centralise l'ensemble de ces activités dans une plateforme unique, organisée autour de **deux univers complémentaires** :

- un **portail web (admin)** pour le personnel de l'école (produire et gérer) ;
- une **application mobile** pour les parents et les élèves (consulter et initier).

### 1.2 Objectifs

| Objectif | Description |
|----------|-------------|
| **Centraliser** | Regrouper toute la gestion scolaire dans un seul système scopé par **école + année scolaire**. |
| **Fluidifier la relation parents↔école** | Offrir un canal unique (messages, demandes, contenus, notifications) remplaçant papier, appels et messageries dispersées. |
| **Piloter par l'attention** | Surfacer le travail en attente sous forme de **files d'attente avec compteurs** sur un tableau de bord. |
| **Sécuriser par les rôles** | Garantir que chaque acteur ne voit et ne fait que ce qui relève de sa fonction. |
| **Outiller la décision** | Produire des rapports et statistiques exploitables par la direction et les autorités (inspection / ministère). |

### 1.3 Principe directeur (à comprendre avant tout)

> **A. L'épine dorsale structurelle :** École → Année scolaire (promotion) → Classe → **Inscription d'un élève**.
> Un élève n'est jamais « juste dans une classe » : il est **inscrit dans une classe pour une année donnée**. Chaque enregistrement (absence, note, facture, transport) est rattaché à cette **inscription annuelle**, pas directement à l'élève.
>
> **B. La boucle parent↔personnel :** les parents (mobile) initient et consomment ; le personnel (web) produit et répond. La majeure partie du système est cette boucle, matérialisée par des **files d'attente** sur le tableau de bord.

---

## 2. Périmètre du projet

### 2.1 Modules inclus (in-scope)

Le portail web s'organise autour de **9 modules principaux** + un menu utilisateur/RH :

1. Tableau de bord
2. Communication
3. Scolarité
4. Suivi et rapports
5. Suivi des inscriptions
6. Transport
7. Gestion financière
8. Autres modules
9. Paramétrage
10. Menu utilisateur / RH (Profil, Pointage, Mon Scan, Déconnexion)

L'application mobile couvre les usages **Parent** et **Élève** (consultation, messages, demandes, notifications, paiement en ligne).

### 2.2 Hors périmètre (out-of-scope, à confirmer)

- Comptabilité analytique complète / connexion à un ERP comptable externe.
- Module RH avancé (paie, congés) — seul le **pointage** est couvert.
- Plateforme e-learning complète (au-delà des quiz / ressources).

### 2.3 Légende de maturité des exigences

- ✅ **Confirmé** — observé dans l'UI / les URLs existantes.
- 🔶 **Inféré** — déduit des labels de menu et du contexte métier ; **à confirmer** lors de la phase de cadrage détaillé.

---

## 3. Acteurs, rôles et permissions

### 3.1 Les deux mondes

| | **Portail web (admin)** | **Application mobile** |
|---|---|---|
| **Qui** | Personnel de l'école | Parents & élèves |
| **Rôle** | Produire & gérer | Consulter & initier |
| **État d'esprit** | « Faire tourner l'école » | « Suivre mon enfant » |

### 3.2 Tableau récapitulatif des rôles

| Rôle | Plateforme | Portée | Fonction principale |
|------|-----------|--------|---------------------|
| **Administrateur / Direction** | Web | Toute l'école | Piloter, décider, valider, configurer |
| **Secrétariat** | Web | Toute l'école (admin) | Traiter le quotidien (demandes, chats, dossiers) |
| **Enseignant** | Web (+ mobile) | Ses classes / matières | Saisir absences, notes, contenus |
| **Encadrant** | Web | Sa fonction | Surveillance, discipline, opérations |
| **Comptable / Finance** | Web | Module financier | Tarifs, factures, paiements, impayés |
| **Personnel transport** | Web | Module transport | Lignes, arrêts, affectations |
| **Parent / Responsable** | Mobile | Ses enfants | Messages, demandes, suivi, paiement |
| **Élève** | Mobile | Soi-même | Consulter cours, notes, jouer aux quiz |

### 3.3 Matrice de permissions (synthèse)

| Module / Action | Direction | Secrétariat | Enseignant | Encadrant | Finance | Transport | Parent | Élève |
|---|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| Tableau de bord (toutes files) | ✔ | ✔ (sa part) | — | — | — | — | — | — |
| Valider devoirs/ressources/albums | ✔ | 🔶 | — | — | — | — | — | — |
| Saisir absences/notes | ✔ | — | ✔ (ses classes) | partiel (absences) | — | — | — | — |
| Verrouiller les notes | ✔ | — | — | — | — | — | — | — |
| Décisions d'admission | ✔ | propose | — | — | — | — | — | — |
| Gérer dossiers élèves / familles | ✔ | ✔ | — | — | — | — | — | — |
| Gérer la finance | ✔ | — | — | — | ✔ | — | — | — |
| Gérer le transport | ✔ | — | — | — | — | ✔ | — | — |
| Configuration système (Paramétrage) | ✔ | — | — | — | — | — | — | — |
| Gérer utilisateurs & rôles | ✔ | — | — | — | — | — | — | — |
| Consulter les rapports | ✔ | partiel | — | — | finance | transport | — | — |
| Pointage (Mon Scan / historique perso) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | — |
| Messages (envoyer à l'école) | — | reçoit | reçoit | — | — | — | ✔ | — |
| Consulter notes/devoirs/absences enfant | — | — | — | — | — | — | ✔ | ✔ (soi) |
| Payer les frais en ligne | — | — | — | — | encaisse | — | ✔ | — |

**Trois conséquences clés :**

1. **Les permissions sont au cœur du système** — ce n'est pas une seule application mais **plusieurs vues** des mêmes données selon le rôle.
2. **Le pattern « à valider » découle de la hiérarchie** : Enseignant *produit* → Direction *valide* → Parent *consulte*. Le contenu ne saute jamais directement de l'enseignant au parent.
3. **Le tableau de bord est propre à chaque rôle** — chaque rôle a ses propres files.

---

## 4. Architecture fonctionnelle

### 4.1 Structure de navigation (portail web)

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

Menu utilisateur / RH (haut-droite)
├── Mon profil
├── Pointage
├── Mon Scan
└── Se déconnecter
```

### 4.2 Vue d'ensemble des flux entre modules

```
        PARAMÉTRAGE  (définit : école, année, rôles, barèmes)
                │  fixe les règles pour tout
                ▼
   SUIVI DES INSCRIPTIONS  → crée → SCOLARITÉ (élèves, classes, inscription)
                                            │
        ┌──────────────┬────────────────────┼───────────────┬──────────────┐
        ▼              ▼                     ▼               ▼              ▼
   COMMUNICATION   TRANSPORT          GESTION FINANCIÈRE  AUTRES        (enregistre :
   (boucle parent) (affectation bus)  (factures/paiements)(cantine…)    absences,
        │              │                     │               │           notes…)
        └──────────────┴─────────┬───────────┴───────────────┘
                                 ▼
                      SUIVI ET RAPPORTS  (analyse l'ensemble)
                                 │
                                 ▼
                        TABLEAU DE BORD  (surface le travail en files)

   Menu utilisateur / RH — fonctionne en parallèle, pour les comptes & le pointage
```

**En résumé :** *Paramétrage* fixe les règles → *Inscriptions* remplit l'école → *Scolarité* gère le quotidien académique → *Communication / Transport / Finance / Autres* servent les élèves inscrits → *Rapports* analyse → *Tableau de bord* surface le travail à faire. Le tout scopé par **école + année scolaire**, mû par la **boucle parent↔personnel**.

---

## 5. Exigences fonctionnelles détaillées par module

> Chaque module est décrit par : sa **finalité métier**, ses **utilisateurs**, ses **fonctionnalités** et ses **connexions**.

### 5.1 Tableau de bord (Dashboard)

**Finalité :** Tour de contrôle. Ne stocke aucune donnée propre — **surface tout ce qui requiert l'attention humaine**, agrégé depuis les autres modules.

**Utilisateurs :** Direction et secrétariat, en début de journée.

**Fonctionnalités (EF-DB) :**

| Réf | Fonctionnalité | Type | Lien |
|-----|----------------|------|------|
| EF-DB-01 | Alerte **code Massar** (nombre d'élèves sans code + lien liste) | ✅ | `/admin/eleves/massar` |
| EF-DB-02 | File **Messages non répondus** (compteur + liste + accès chat) | ✅ | `/admin/chats/{id}` |
| EF-DB-03 | File **Devoirs à valider** | ✅ | |
| EF-DB-04 | File **Ressources à valider** | ✅ | |
| EF-DB-05 | File **Albums à valider** | ✅ | |
| EF-DB-06 | File **Demandes non traitées** | ✅ | |
| EF-DB-07 | Liste **Absences du mois** | ✅ | |
| EF-DB-08 | Liste **Disciplines du mois** | ✅ | |
| EF-DB-09 | Liste **Évaluations du mois** (compteur) | ✅ | |
| EF-DB-10 | File **Objets perdus** | ✅ | |
| EF-DB-11 | Bloc **Note interne** (dernière note + « Lire plus ») | ✅ | `/admin/contents/internal_note_view/{id}` |
| EF-DB-12 | Bloc **Dernières tâches** de l'utilisateur | ✅ | |
| EF-DB-13 | Bloc **Avertissement des absences** (compteur + « Consulter la liste ») | ✅ | `/admin/absences/successives` |
| EF-DB-14 | Bloc **Connexions application mobile** (utilisateurs actifs) | ✅ | |
| EF-DB-15 | Bloc **Anniversaires** (aujourd'hui + à venir, liens profils) | ✅ | |
| EF-DB-16 | **Recherche rapide** « Trouver un élève » | ✅ | |

**Trois types de widgets :** files alimentées par les utilisateurs (messages, demandes, devoirs) ; alertes auto-détectées par traitements de fond (Massar, absences, anniversaires) ; listes de monitoring (lecture seule).

**Connexions :** lecture seule sur tous les autres modules.

---

### 5.2 Communication

**Finalité :** Gérer toute la relation parents↔école et diffuser les contenus pédagogiques. **Cœur du produit** — c'est pourquoi les parents ouvrent l'app.

**Utilisateurs :** Secrétariat & enseignants (produisent/répondent) ; parents (consomment/initient sur mobile).

**Fonctionnalités (EF-CO) :**

**Chats / Messages**
- EF-CO-01 ✅ Lister les conversations (par parent / élève / classe)
- EF-CO-02 ✅ Ouvrir une conversation et **répondre**
- EF-CO-03 🔶 Changer le statut (répondu / clos)
- EF-CO-04 🔶 Filtrer par statut, classe, date
- EF-CO-05 🔶 Notifier le parent (push mobile)

**Demandes (requests)**
- EF-CO-06 🔶 Lister les demandes (attestation, rendez-vous…)
- EF-CO-07 🔶 Traiter une demande (générer document / planifier RDV)
- EF-CO-08 🔶 Changer le statut : **non traitée → en cours → traitée**

**Devoirs / Ressources / Albums** (workflow « à valider » commun)
- EF-CO-09 🔶 Créer / éditer / supprimer (lier à classe + matière + date)
- EF-CO-10 🔶 **Valider / rejeter** (file « à valider »)
- EF-CO-11 🔶 Publier vers les parents
- EF-CO-12 🔶 Définir la visibilité

**Notes internes**
- EF-CO-13 ✅ Créer une note interne (titre, contenu, date)
- EF-CO-14 ✅ Afficher / consulter (« Lire plus »)
- EF-CO-15 🔶 Visibilité staff uniquement

**Diffusion (broadcast)**
- EF-CO-16 🔶 Envoyer un message de masse (email / SMS / push)
- EF-CO-17 🔶 Cibler une audience (tous / classe / parents / enseignants)

**Connexions :** Scolarité (tout message porte *sur un élève/classe*), Tableau de bord (alimente ses files), Inscriptions (demandes d'attestation).

---

### 5.3 Scolarité

**Finalité :** Épine dorsale académique — gérer toute la vie scolaire de l'élève. **Substrat** sur lequel repose le reste du système.

**Utilisateurs :** Secrétariat (dossiers), enseignants (absences, notes), direction (supervision).

**Fonctionnalités (EF-SC) :**

**Élèves (Base d'élèves)** — `/admin/eleves`
- EF-SC-01 ✅ Lister / filtrer (classe, statut, année)
- EF-SC-02 ✅ Voir la fiche détaillée
- EF-SC-03 ✅ Créer un élève
- EF-SC-04 ✅ Éditer (contact, santé, scolarité)
- EF-SC-05 ✅ Archiver / désactiver
- EF-SC-06 ✅ Liste des élèves **sans code Massar** + édition du code

**Classes / niveaux / groupes** — `/admin/classes`
- EF-SC-07 ✅ Créer / configurer (nom, niveau, capacité, année)
- EF-SC-08 ✅ Assigner enseignant principal + staff
- EF-SC-09 ✅ Gérer la composition (roster)
- EF-SC-10 ✅ Archiver en fin d'année

**Enseignants** — `/admin/enseignants`
- EF-SC-11 ✅ Lister / créer / éditer
- EF-SC-12 ✅ Affecter aux classes et matières
- EF-SC-13 ✅ Gérer le statut (actif / archivé)

**Encadrants** — `/admin/encadrants`
- EF-SC-14 ✅ Lister / créer / éditer (personnel non-enseignant)
- EF-SC-15 ✅ Assigner des rôles (surveillance, admin…)

**Familles / Parents** — `/admin/parents`
- EF-SC-16 ✅ Lister les familles
- EF-SC-17 ✅ Créer un compte parent + lier aux élèves
- EF-SC-18 ✅ Éditer contacts / préférences
- EF-SC-19 ✅ Voir les enfants associés

**Matières**
- EF-SC-20 🔶 Créer / éditer (nom, coefficient, niveau)

**Emploi du temps** — `/admin/cours`
- EF-SC-21 ✅ Gérer le planning par classe / enseignant
- EF-SC-22 ✅ Définir les créneaux (jour, heure, salle, matière)
- EF-SC-23 ✅ Éditer / supprimer une entrée
- EF-SC-24 🔶 Dupliquer un emploi du temps

**Absences & discipline** — `/admin/absences`
- EF-SC-25 ✅ Filtrer par classe et date
- EF-SC-26 ✅ Afficher la liste des élèves de la classe
- EF-SC-27 ✅ Saisir le statut (présent / absent / retard / justifié)
- EF-SC-28 ✅ Enregistrer une action de discipline
- EF-SC-29 ✅ Sauvegarder / mettre à jour la session
- EF-SC-30 ✅ Consulter les **absences successives** (avertissements)

**Évaluations & notes** — `/admin/evaluations`
- EF-SC-31 ✅ Créer une évaluation (classe + matière)
- EF-SC-32 ✅ Définir les paramètres (date, coefficient, type)
- EF-SC-33 ✅ Saisir les notes par élève
- EF-SC-34 ✅ Éditer / supprimer

**Évaluations à valider** — `/admin/evaluations/examens_temporaire`
- EF-SC-35 ✅ Lister les évaluations en attente
- EF-SC-36 ✅ Revoir les notes
- EF-SC-37 ✅ Valider ou rejeter / renvoyer
- EF-SC-38 ✅ **Verrouiller** les notes après validation

**Compétences** — `/admin/competences/comp_evaluation`
- EF-SC-39 ✅ Sélectionner classe + élève
- EF-SC-40 ✅ Saisir les niveaux (non acquis / en cours / acquis)
- EF-SC-41 ✅ Sauvegarder / mettre à jour
- EF-SC-42 🔶 Générer un rapport de compétences par élève

**Grille d'apprentissage** — `/admin/learn`
- EF-SC-43 ✅ Définir les grilles / listes de compétences
- EF-SC-44 ✅ Grouper en domaines
- EF-SC-45 ✅ Éditer / réorganiser
- EF-SC-46 🔶 Associer aux classes / curricula

**Jeux éducatifs / Quiz** — `/admin/quiz`
- EF-SC-47 ✅ Créer un quiz lié à matière / classe
- EF-SC-48 ✅ Définir questions, réponses, scoring
- EF-SC-49 ✅ Assigner aux classes
- EF-SC-50 ✅ Voir les résultats / participation

**Tâches internes** — `/admin/ti_taches`
- EF-SC-51 ✅ Créer une tâche pour le staff
- EF-SC-52 ✅ Assigner (utilisateur, échéance, priorité)
- EF-SC-53 ✅ Mettre à jour le statut (à faire / en cours / fait)
- EF-SC-54 ✅ Filtrer par assigné / statut / module

**Connexions :** Inscriptions l'alimente (nouveaux élèves) ; Finance facture ses inscrits ; Communication porte sur ses élèves/classes ; Rapports agrège ses données.

---

### 5.4 Suivi et rapports

**Finalité :** Transformer les données opérationnelles en **information décisionnelle** (direction, inspection). Lecture seule — ne crée rien.

**Fonctionnalités (EF-RA) :**
- EF-RA-01 🔶 Rapports de **fréquentation** (absences, retards, avertissements)
- EF-RA-02 🔶 **Statistiques de résultats** (notes, moyennes, taux de réussite)
- EF-RA-03 🔶 Rapports de **discipline**
- EF-RA-04 🔶 Filtrer par classe / niveau / matière / enseignant / période
- EF-RA-05 🔶 **Exporter** (PDF / Excel)
- EF-RA-06 🔶 Sauvegarder des **rapports favoris**

**Workflow :** choisir un type → appliquer des filtres → le système agrège → afficher graphiques/tableaux → exporter → (option) sauvegarder le filtre.

**Connexions :** lit Scolarité (absences, notes, discipline), Finance (paiements), Inscriptions (taux de conversion).

---

### 5.5 Suivi des inscriptions

**Finalité :** Le **tunnel d'admission** — gérer les candidatures, du premier contact à l'enfant pleinement inscrit. — `/admin/inscriptions`

**Utilisateurs :** Secrétariat / bureau des admissions.

**Fonctionnalités (EF-IN) :**
- EF-IN-01 🔶 Créer / recevoir une **demande d'inscription**
- EF-IN-02 🔶 Suivre le **statut** (en attente / acceptée / refusée / en cours)
- EF-IN-03 🔶 Gérer les **documents requis** (complétude)
- EF-IN-04 🔶 Associer / planifier le **code Massar**
- EF-IN-05 🔶 **Décision** d'admission
- EF-IN-06 🔶 **Affecter** à une promotion + classe
- EF-IN-07 🔶 **Convertir** une candidature en élève + inscription
- EF-IN-08 🔶 Gérer les **frais d'inscription** (lien finance)
- EF-IN-09 🔶 Rapports d'inscription (nombre, taux de conversion)

**Workflow (le tunnel) :** Candidature reçue (`en attente`) → vérification documents + Massar → décision (accepté/refusé) → affectation promotion+classe → **conversion** en élève réel → l'enfant entre dans Scolarité et Finance.

**Connexions :** *alimente* Scolarité et Finance ; codes Massar incomplets ressurgissent dans l'alerte du tableau de bord.

---

### 5.6 Transport

**Finalité :** Gérer les services de bus — lignes, passagers, personnel.

**Utilisateurs :** Coordinateur transport.

**Fonctionnalités (EF-TR) :**
- EF-TR-01 🔶 Configurer les **lignes** (trajet, horaires, chauffeur, capacité)
- EF-TR-02 🔶 Définir les **arrêts**
- EF-TR-03 🔶 **Affecter les élèves** aux lignes / arrêts
- EF-TR-04 🔶 Gérer le **personnel transport** (chauffeurs, accompagnateurs)
- EF-TR-05 🔶 Suivre **présence / incidents**
- EF-TR-06 🔶 **Imprimer les listes** chauffeurs
- EF-TR-07 🔶 Suivre les **paiements transport** (lien finance)
- EF-TR-08 🔶 Rapports de présence transport

**Connexions :** Scolarité (affecte ses élèves), Finance (frais transport → factures), Rapports.

---

### 5.7 Gestion financière

**Finalité :** Gérer l'argent — définir les frais, facturer, encaisser, relancer les impayés.

**Utilisateurs :** Comptable / finance, direction.

**Fonctionnalités (EF-FI) :**
- EF-FI-01 🔶 Définir la **tarification** (par niveau / service : scolarité, transport, cantine, activités)
- EF-FI-02 🔶 **Générer les factures** (par élève / famille, périodique)
- EF-FI-03 🔶 **Enregistrer les paiements** (espèces, chèque, virement, en ligne)
- EF-FI-04 🔶 Gérer paiements **partiels** et soldes
- EF-FI-05 🔶 Suivre les **impayés** et envoyer des relances
- EF-FI-06 🔶 Produire des **rapports financiers** (revenu par période / service / niveau)

**Workflow (cycle de facturation) :** définir tarifs → générer factures (mensuel/trimestriel) → enregistrer paiements → suivre impayés/relances → rapports.

**Connexions :** Scolarité & Inscriptions (qui facturer), Transport (frais transport), Rapports. Chaque facture est scopée à élève + promotion.

---

### 5.8 Autres modules

**Finalité :** Services complémentaires hors cœur académique.

**Fonctionnalités (EF-AU) :**

**Objets perdus** ✅
- EF-AU-01 🔶 Enregistrer un objet trouvé (description, date, lieu)
- EF-AU-02 🔶 Suivre le statut (non réclamé / restitué)
- EF-AU-03 🔶 Lier à un élève si connu

**Cantine / restauration** 🔶
- EF-AU-04 🔶 Gérer abonnements repas, présence, facturation

**Activités parascolaires / clubs** 🔶
- EF-AU-05 🔶 Créer activités, inscrire élèves, facturer

**Stock / matériel, bibliothèque** 🔶
- EF-AU-06 🔶 Inventaire / prêts de livres

Chaque sous-service suit le même scoping école + année et son propre CRUD (+ facturation éventuelle).

---

### 5.9 Paramétrage

**Finalité :** Définir les **règles et la structure** que tous les modules respectent. Configuré rarement, gouverne tout.

**Utilisateurs :** Direction / administrateur système.

**Fonctionnalités (EF-PA) :**
- EF-PA-01 🔶 Configurer l'**établissement / groupe scolaire** (identité, contacts, logo)
- EF-PA-02 🔶 Gérer les **années scolaires / périodes** — *le master switch qui lance le cycle annuel*
- EF-PA-03 🔶 Gérer les **utilisateurs et rôles** (permissions)
- EF-PA-04 🔶 Configurer **matières / coefficients / barèmes**
- EF-PA-05 🔶 Définir les **modèles de communication** (SMS / email / push)
- EF-PA-06 🔶 Configurer les **intégrations** (passerelles de paiement, services externes)

**Connexions :** définit les fondations dont tout dépend — surtout **année scolaire** et **rôles**.

---

### 5.10 Menu utilisateur / RH

**Finalité :** Compte personnel + pointage du personnel.

**Fonctionnalités (EF-RH) :**
- EF-RH-01 ✅ **Mon Profil** : voir / éditer ses infos, photo, rôle — `/admin/utilisateurs/view/{id}`
- EF-RH-02 🔶 Changer mot de passe / langue
- EF-RH-03 ✅ **Pointage** : historique (date, heure, type) — `/admin/rh/pointage/history`
- EF-RH-04 ✅ **Mon Scan** : scanner badge / QR → entrée pointage IN/OUT — `/admin/rh/pointage/scan`
- EF-RH-05 ✅ **Se déconnecter** — `/login?logout`

---

### 5.11 Application mobile (Parents & Élèves)

**Fonctionnalités Parent (EF-MP) :**
- EF-MP-01 Envoyer des **messages** à l'école (par enfant)
- EF-MP-02 Soumettre des **demandes** (attestation, rendez-vous…)
- EF-MP-03 Consulter **devoirs, notes, absences, albums, annonces** de son enfant
- EF-MP-04 Recevoir des **notifications** (push)
- EF-MP-05 **Payer les frais** en ligne
- EF-MP-06 Portée stricte : **uniquement ses propres enfants**

**Fonctionnalités Élève (EF-ME) :**
- EF-ME-01 Consulter son **emploi du temps**
- EF-ME-02 Voir ses **devoirs, notes, ressources**
- EF-ME-03 Jouer aux **quiz / jeux éducatifs**
- EF-ME-04 Lecture seule / participation — pas de données d'autrui

---

## 6. Modèle de données

### 6.1 Entités principales

| Entité | Attributs clés | Relations |
|--------|----------------|-----------|
| **Établissement** | id, nom, adresse, contact, logo, paramètres | 1‑N Années scolaires |
| **Année scolaire / Promotion** | id, libellé (2025/2026), dates début/fin, statut | appartient à 1 établissement ; 1‑N classes, élèves, inscriptions |
| **Élève** | id, nom, date naissance, code Massar, genre, statut, photo | 1‑N inscriptions ; N responsables ; 1‑N absences/notes |
| **Responsable (Parent)** | id, nom, contact, identifiants login | N élèves ; 1‑N conversations ; reçoit notifications |
| **Classe / Groupe** | id, libellé, niveau, capacité | appartient à 1 promotion ; 1‑N élèves ; N enseignants |
| **Enseignant** | id, nom, contact, matières | affecté à classes/matières ; lié aux évaluations |
| **Encadrant / Personnel** | id, nom, rôle, contact, contrat | affecté à des fonctions |

### 6.2 Entités académiques

| Entité | Attributs clés | Relations |
|--------|----------------|-----------|
| **Matière** | id, nom, coefficient, niveau | 1‑N évaluations |
| **Inscription** | id, élève_id, classe_id, promotion_id, statut | rattache l'élève à classe+année |
| **Évaluation** | id, type, date, période, matière, note max | classe+matière ; 1‑N notes |
| **Note (mark)** | élève_id, évaluation_id, score, commentaires | — |
| **Absence / Retard** | id, élève_id, date, session, type, justification, statut | alimente alertes |
| **Discipline** | id, élève_id, date, type, description, suivi | — |
| **Compétence** | id, libellé, domaine, grille_id | — |
| **Évaluation compétence** | élève_id, compétence_id, niveau (non acquis/en cours/acquis) | — |
| **Grille d'apprentissage** | id, niveau/matière, domaines | 1‑N compétences |
| **Quiz / Jeu éducatif** | id, matière/classe, questions, scoring | 1‑N résultats |

### 6.3 Entités communication

| Entité | Attributs clés |
|--------|----------------|
| **ChatThread** | id, participants (parent, staff), élève lié, statut (ouvert/clos), dernière activité |
| **Message** | id, thread_id, auteur_id, texte, horodatage, type (parent/staff) |
| **Note interne** | id, titre, contenu, date publication, visibilité (staff) |
| **Ressource pédagogique** | id, titre, type (doc/vidéo/lien), classe/matière, statut validation |
| **Devoir** | id, titre, échéance, classe/matière, enseignant, statut validation |
| **Album** | id, titre, nb photos, visibilité, statut validation |
| **Demande** | id, parent_id, type, statut (non traitée/en cours/traitée) |

### 6.4 Entités RH, transport, finance

| Entité | Attributs clés |
|--------|----------------|
| **Pointage (Time entry)** | id, personnel_id, date, heure, type (in/out), source (scan/manuel) |
| **Ligne de transport** | id, nom, trajet, chauffeur, capacité |
| **Inscription transport** | id, élève_id, ligne_id, période, frais |
| **Tarif** | id, type service, niveau, montant |
| **Facture** | id, élève_id, période, montant total, échéance, statut |
| **Paiement** | id, facture_id, montant, date, méthode |

### 6.5 Règles de scoping

- Toute donnée transactionnelle (absence, note, facture, transport) est rattachée à l'**inscription année-spécifique**, pas directement à l'élève.
- Le filtre **école + année scolaire** est systématiquement appliqué.

---

## 7. Workflows transversaux

### 7.1 Le pattern « à valider » (réutilisé)

```
Créer → en attente → Valider / Rejeter → Publier
```

Appliqué à : **devoirs, ressources, albums, demandes, évaluations, inscriptions**. → **Un seul mécanisme réutilisé**, pas plusieurs fonctionnalités séparées.

### 7.2 Boucle de communication parent↔école

1. Parent (mobile) choisit son enfant → envoie un message.
2. Le système crée/met à jour un *ChatThread* → statut **non répondu**.
3. Le thread apparaît dans la file « Messages non répondus » du tableau de bord.
4. Le staff ouvre, répond → statut **répondu/clos** → quitte la file → parent notifié.

### 7.3 Alerte d'absence

1. L'enseignant saisit les absences quotidiennes.
2. Un **traitement de fond** agrège par élève et applique les règles d'alerte (absences successives / seuil).
3. Les élèves dépassant le seuil apparaissent dans « Avertissement des absences ».
4. L'administration contacte les parents et journalise le suivi.

### 7.4 Tunnel d'inscription → conversion

Voir [5.5](#55-suivi-des-inscriptions). La conversion d'une candidature acceptée crée l'**Élève + Inscription**, qui se propagent ensuite dans Scolarité et Finance.

---

## 8. Exigences non fonctionnelles

| Réf | Catégorie | Exigence |
|-----|-----------|----------|
| ENF-01 | **Sécurité / RBAC** | Contrôle d'accès basé sur les rôles à chaque écran et action ; un enseignant ne voit que ses classes, un parent que ses enfants. |
| ENF-02 | **Authentification** | Login sécurisé (hash de mot de passe), gestion de session, déconnexion explicite ; option 2FA pour la direction 🔶. |
| ENF-03 | **Multi-tenant / scoping** | Isolation stricte par établissement et par année scolaire. |
| ENF-04 | **Performance** | Temps de réponse < 2 s sur les écrans courants ; pagination des listes volumineuses. |
| ENF-05 | **Disponibilité** | Cible 99,5 % en période scolaire ; sauvegardes quotidiennes. |
| ENF-06 | **Multilingue** | FR par défaut ; support de l'arabe et préférence de langue par utilisateur 🔶. |
| ENF-07 | **Notifications** | Push mobile, email, SMS via modèles paramétrables. |
| ENF-08 | **Exports** | PDF et Excel pour les rapports et listes. |
| ENF-09 | **Traçabilité / Audit** | Journalisation des actions sensibles (validations, verrouillage notes, décisions d'admission, paiements). |
| ENF-10 | **RGPD / Protection des données** | Consentement, minimisation, droit d'accès/rectification ; données sensibles (santé) protégées. |
| ENF-11 | **Accessibilité / Responsive** | Portail web responsive ; app mobile iOS + Android. |
| ENF-12 | **Conformité Massar** | Gestion et contrôle de complétude du code Massar. |
| ENF-13 | **Paiement en ligne** | Intégration passerelle de paiement sécurisée (PCI-DSS via prestataire). |

---

## 9. Exigences techniques

> Les choix ci-dessous sont **indicatifs** et à arbitrer en phase de conception (compatibilité avec la base de code existante de Boti à confirmer — les URLs `/admin/...` suggèrent une application web serveur classique).

| Domaine | Recommandation indicative |
|---------|---------------------------|
| **Architecture** | Application web (portail admin) + API back-end + applications mobiles (parents/élèves). |
| **Back-end** | Framework MVC serveur (ex. PHP/Symfony-Laravel ou Node/Java selon l'existant) exposant une API REST/JSON pour le mobile. |
| **Base de données** | SGBD relationnel (MySQL/PostgreSQL) — modèle scopé école+année. |
| **Mobile** | Application native ou cross-platform (Flutter / React Native) consommant l'API. |
| **Notifications** | Service push (FCM/APNs), passerelle SMS, SMTP email. |
| **Paiement** | Passerelle locale (ex. CMI au Maroc) ou internationale. |
| **Tâches de fond** | Jobs planifiés (détection absences, anniversaires, alertes Massar, génération factures). |
| **Sécurité** | HTTPS partout, hash de mots de passe (bcrypt/argon2), RBAC centralisé, protection CSRF/XSS/SQLi. |
| **Hébergement** | Cloud ou serveur dédié avec sauvegardes automatisées. |

---

## 10. Livrables et planning

### 10.1 Livrables

| # | Livrable |
|---|----------|
| L1 | Spécifications fonctionnelles détaillées validées (confirmation des points 🔶) |
| L2 | Maquettes / prototype UI (web + mobile) |
| L3 | Modèle de données physique |
| L4 | Portail web admin (modules confirmés ✅ en priorité) |
| L5 | Application mobile parents & élèves |
| L6 | Module de rapports et exports |
| L7 | Documentation utilisateur & technique |
| L8 | Recette, jeu de tests, déploiement |

### 10.2 Phasage recommandé

| Phase | Contenu | Priorité |
|-------|---------|----------|
| **Phase 0 — Cadrage** | Confirmer tous les points 🔶 (expansion des menus réels), valider le modèle de données. | Préalable |
| **Phase 1 — Socle** | Paramétrage (établissement, année, rôles), Scolarité (élèves, classes, enseignants, parents), authentification & RBAC. | Haute |
| **Phase 2 — Cœur métier** | Absences/discipline, Évaluations/notes (+ validation), Communication (chats, demandes, contenus à valider), Tableau de bord. | Haute |
| **Phase 3 — Services** | Inscriptions, Finance, Transport, Pointage/RH. | Moyenne |
| **Phase 4 — Mobile & Rapports** | App parents/élèves, notifications, Suivi et rapports, exports. | Moyenne |
| **Phase 5 — Compléments** | Autres modules (cantine, clubs, objets perdus, bibliothèque), intégrations paiement. | Basse |

---

## 11. Critères d'acceptation

- **CA-01** Chaque rôle n'accède qu'aux modules/données autorisés (cf. matrice §3.3) — vérifié par tests de permission.
- **CA-02** Le pattern « à valider » fonctionne de bout en bout (création → file → validation → publication mobile) pour devoirs, ressources, albums, évaluations.
- **CA-03** La boucle de communication parent↔école est complète (message mobile → file dashboard → réponse → notification).
- **CA-04** Les compteurs du tableau de bord reflètent en temps réel l'état des files.
- **CA-05** Les alertes auto-détectées (absences successives, code Massar manquant, anniversaires) s'affichent correctement.
- **CA-06** Le tunnel d'inscription convertit une candidature acceptée en élève + inscription propagés dans Scolarité et Finance.
- **CA-07** Toutes les données sont correctement scopées par école + année scolaire.
- **CA-08** Les notes verrouillées après validation ne sont plus modifiables.
- **CA-09** Le pointage (Mon Scan) crée des entrées IN/OUT horodatées consultables dans l'historique.
- **CA-10** Les rapports s'exportent correctement en PDF et Excel.

---

## 12. Annexes

### 12.1 Cartographie des URLs connues (portail web)

| Écran | URL |
|-------|-----|
| Tableau de bord | `/admin/` |
| Élèves sans code Massar | `/admin/eleves/massar` |
| Chats | `/admin/chats` · `/admin/chats/{id}` |
| Note interne (vue) | `/admin/contents/internal_note_view/{id}` |
| Base d'élèves | `/admin/eleves` |
| Classes | `/admin/classes` |
| Enseignants | `/admin/enseignants` |
| Encadrants | `/admin/encadrants` |
| Familles / Parents | `/admin/parents` |
| Emploi du temps | `/admin/cours` |
| Absences & discipline | `/admin/absences` |
| Absences successives | `/admin/absences/successives` |
| Évaluations & notes | `/admin/evaluations` |
| Évaluations à valider | `/admin/evaluations/examens_temporaire` |
| Compétences | `/admin/competences/comp_evaluation` |
| Grille d'apprentissage | `/admin/learn` |
| Jeux éducatifs / Quiz | `/admin/quiz` |
| Tâches internes | `/admin/ti_taches` |
| Suivi des inscriptions | `/admin/inscriptions` |
| Communication / contenus | `/admin/contents` |
| Mon Profil | `/admin/utilisateurs/view/{id}` |
| Pointage (historique) | `/admin/rh/pointage/history` |
| Mon Scan | `/admin/rh/pointage/scan` |
| Déconnexion | `/login?logout` |

### 12.2 Points à confirmer (🔶) en phase de cadrage

Les sous-menus de **Communication, Suivi et rapports, Transport, Gestion financière, Autres modules et Paramétrage** ont été reconstruits à partir des labels et URLs ; ils doivent être **confirmés** en ouvrant les menus déroulants réels de l'application Boti. Tout élément marqué 🔶 dans ce document relève de cette validation.

### 12.3 Glossaire

| Terme | Définition |
|-------|------------|
| **Promotion** | Année scolaire / cohorte (ex. 2025/2026). |
| **Code Massar** | Identifiant officiel de l'élève (système éducatif marocain). |
| **Encadrant** | Personnel non-enseignant (surveillance, administration). |
| **File / Queue** | Liste de travail en attente affichée sur le tableau de bord. |
| **À valider** | Statut d'un contenu en attente d'approbation par la direction. |
| **Pointage** | Enregistrement du temps de présence du personnel. |
| **Inscription** | Rattachement d'un élève à une classe pour une année donnée. |

---

> **En une phrase :** Le personnel fait tourner l'école depuis le portail web (chaque rôle ne voyant que sa part), les parents et élèves vivent sur l'app mobile, et tout le système est la **boucle entre eux** — les **permissions** décidant qui voit et fait quoi, le tout scopé par **école + année scolaire**.
