# Boti School – Utilisateurs, Rôles & Permissions

> Décrit chaque type d'utilisateur : qui il est, où il travaille (web/mobile),
> ce qu'il peut faire, et ce qu'il ne peut PAS faire.

---

## Le principe fondamental : deux mondes

Le système se divise en **deux populations sur deux plateformes** :

| | **Portail web (admin)** | **Application mobile** |
|---|---|---|
| **Qui** | Le personnel de l'école | Parents & élèves |
| **Rôle** | *Produire & gérer* | *Consulter & initier* |
| **État d'esprit** | « Faire tourner l'école » | « Suivre mon enfant » |

Presque toute l'activité du système est un échange entre ces deux mondes :
le personnel produit du contenu et traite les files d'attente ; les parents
consultent le contenu et créent des demandes.

---

## Tableau récapitulatif des rôles

| Rôle | Plateforme | Portée | Fonction principale |
|------|-----------|--------|---------------------|
| Administrateur / Direction | Web | Toute l'école | Piloter, décider, valider, configurer |
| Secrétariat | Web | Toute l'école (admin) | Traiter le quotidien (demandes, chats, dossiers) |
| Enseignant | Web (+ mobile) | Ses classes/matières | Saisir absences, notes, contenus |
| Encadrant | Web | Sa fonction | Surveillance, discipline, opérations |
| Comptable / Finance | Web | Module financier | Tarifs, factures, paiements, impayés |
| Personnel transport | Web | Module transport | Lignes, arrêts, affectations |
| Parent / Responsable | Mobile | Ses enfants | Messages, demandes, suivi, paiement |
| Élève | Mobile | Soi-même | Consulter cours, notes, jouer aux quiz |

---

## 1. Administrateur / Direction

**Qui :** Directeur, direction pédagogique, management de l'établissement.
**Plateforme :** Portail web. **Utilisateur "super-pouvoir".**

**Portée :** Accès à **tout** — tous les modules, toutes les classes, tous les élèves.

**Ce qu'il PEUT faire :**
- Consulter et piloter via le **Tableau de bord** (toutes les files et alertes).
- **Valider / rejeter** : devoirs, ressources, albums, évaluations.
- **Verrouiller les notes** après validation.
- Prendre les décisions d'**admission** (inscriptions).
- Gérer **tous les modules** : scolarité, communication, finance, transport, etc.
- **Configurer le système** (Paramétrage) : établissement, années scolaires, rôles, barèmes, modèles.
- Créer/gérer les **utilisateurs et rôles**.
- Consulter tous les **rapports**.

**Ce qu'il NE fait généralement PAS :**
- La saisie quotidienne de masse (déléguée au secrétariat/enseignants).

**Le Tableau de bord est conçu d'abord pour lui.**

---

## 2. Secrétariat

**Qui :** Personnel administratif, accueil.
**Plateforme :** Portail web. **L'opérateur quotidien.**

**Portée :** Large accès administratif à l'école (souvent sans la configuration système).

**Ce qu'il PEUT faire :**
- Traiter les **demandes** des parents (attestations, rendez-vous) : non traitée → traitée.
- Répondre aux **chats** parents (messages non répondus).
- Gérer les **dossiers élèves** (création, édition, archivage).
- Gérer les **inscriptions** : applications, documents, **codes Massar**.
- Gérer les **familles/parents** (comptes, liens enfants).
- Gérer **classes**, affectations, plannings selon l'organisation.

**Ce qu'il NE fait PAS (selon droits) :**
- La configuration système avancée.
- Souvent pas la validation pédagogique (réservée à la direction).

**C'est lui qui vide la plupart des files du tableau de bord.**

---

## 3. Enseignant

**Qui :** Les professeurs.
**Plateforme :** Portail web (parfois mobile). **Le producteur de contenu.**

**Portée :** **Uniquement ses propres classes et matières** — pas toute l'école.

**Ce qu'il PEUT faire :**
- Saisir les **absences et retards** de ses classes.
- Saisir les **notes / évaluations** de ses matières.
- Logger les **incidents de discipline**.
- Publier **devoirs, ressources, albums** (→ entrent en « à valider »).
- Gérer **compétences** et grilles d'apprentissage.
- Créer/assigner des **quiz / jeux éducatifs**.
- Consulter son **emploi du temps**.

**Important :** son contenu passe souvent par une file **« à valider »** —
la direction approuve avant que les parents ne le voient.

**Ce qu'il NE fait PAS :**
- Voir les classes des autres enseignants.
- Accéder à la finance, au transport, à la configuration.
- Valider son propre contenu (la direction le fait).

**Il alimente le système ; il ne le pilote pas.**

---

## 4. Encadrant (personnel non-enseignant)

**Qui :** Surveillants, assistants de discipline, assistants administratifs.
**Plateforme :** Portail web. **Le support / opérations.**

**Portée :** Limitée à sa fonction.

**Ce qu'il PEUT faire :**
- Surveillance et suivi des **absences**.
- Gestion de la **discipline**.
- Tâches opérationnelles (ex. **objets perdus**).
- Tâches internes assignées.

**Ce qu'il NE fait PAS :**
- Saisie des notes (réservée aux enseignants).
- Finance, transport, configuration.

---

## 5. Comptable / Personnel finance

**Qui :** Comptable, gestion financière.
**Plateforme :** Portail web. **Le spécialiste back-office.**

**Portée :** **Uniquement le module financier.**

**Ce qu'il PEUT faire :**
- Définir la **tarification** (par niveau, service).
- Générer les **factures**.
- Enregistrer les **paiements** (espèces, chèque, virement, en ligne).
- Suivre les **impayés** et relances.
- Produire les **rapports financiers**.
- Pointer ses heures (Mon Scan / Pointage).

**Ce qu'il NE fait PAS :**
- Scolarité, communication, validation pédagogique.

---

## 6. Personnel transport

**Qui :** Coordinateur transport (et chauffeurs/accompagnateurs en données).
**Plateforme :** Portail web. **Le spécialiste logistique.**

**Portée :** **Uniquement le module transport.**

**Ce qu'il PEUT faire :**
- Configurer **lignes, arrêts, horaires**.
- **Affecter les élèves** aux lignes/arrêts.
- Suivre la présence transport, imprimer les listes chauffeurs.
- (Les frais transport remontent vers la finance.)
- Pointer ses heures.

**Ce qu'il NE fait PAS :**
- Scolarité, finance détaillée, configuration.

---

## 7. Parent / Responsable

**Qui :** Parents et tuteurs légaux.
**Plateforme :** **Application mobile uniquement.** **La raison d'être du système.**

**Portée :** **Uniquement ses propres enfants.** Ne touche JAMAIS le portail admin.

**Ce qu'il PEUT faire :**
- Envoyer des **messages** à l'école (par enfant).
- Soumettre des **demandes** (attestation, rendez-vous…).
- Consulter **devoirs, notes, absences, albums photos, annonces** de son enfant.
- Recevoir des **notifications**.
- **Payer les frais** en ligne (souvent).

**Ce qu'il NE fait PAS :**
- Voir d'autres élèves que les siens.
- Accéder à quoi que ce soit du portail admin.

**Tout ce qu'il fait crée une tâche dans une file côté personnel.**
C'est autour de lui que tourne la boucle parent↔école.

---

## 8. Élève

**Qui :** Les élèves.
**Plateforme :** **Application mobile.** **Accès le plus limité.**

**Ce qu'il PEUT faire :**
- Consulter son **emploi du temps**.
- Voir ses **devoirs, notes, ressources**.
- Jouer aux **quiz / jeux éducatifs**.

**Ce qu'il NE fait PAS :**
- Générer du travail administratif.
- Accéder aux données des autres.

**Surtout en lecture seule / participation.**

---

## Mapping : qui fait quoi, où

```
PORTAIL WEB (faire tourner l'école)        APP MOBILE (consulter & initier)
─────────────────────────────────         ────────────────────────────────
Direction      → tout, décisions           Parents   → messages, demandes,
Secrétariat    → demandes, chats,                       suivi enfant, paiement,
                 dossiers, inscriptions                 notifications
Enseignants    → absences, notes,          Élèves    → emploi du temps,
                 devoirs/contenus (à valider)           devoirs, notes, quiz
Encadrants     → surveillance, discipline
Finance        → factures, paiements
Transport      → lignes, affectations
(tout le staff)→ Mon Scan / Pointage (ses heures)
```

---

## Trois conséquences clés

1. **Les permissions sont au cœur du système, pas une option.**
   Un enseignant ne doit pas voir les classes d'un autre ; un parent ne voit que
   son enfant ; un comptable ne voit que la finance. Ce n'est pas une seule
   application mais **plusieurs vues** des mêmes données selon le rôle.

2. **Le pattern « à valider » découle de la hiérarchie des rôles.**
   Enseignant *produit* → direction *valide* → parent *consulte*.
   Le contenu ne saute jamais directement de l'enseignant au parent.

3. **Le tableau de bord est propre à chaque rôle.**
   « Messages non répondus » concerne le secrétariat ; « évaluations à valider »
   concerne la direction. Chaque rôle a en réalité **ses propres files**.

---

## En une phrase

> Le personnel fait tourner l'école depuis le portail web (chaque rôle ne voyant
> que sa part), les parents et élèves vivent sur l'app mobile, et tout le système
> est la **boucle entre eux** — les **permissions** décidant qui voit et fait quoi.
