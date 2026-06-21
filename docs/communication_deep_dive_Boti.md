# Boti School – Module Communication : Métier & Workflows

> Deep-dive du module **Communication** — angle métier & workflows.
> Pour chaque sous-fonction : à quoi ça sert, qui fait quoi, dans quel ordre,
> quels statuts, quelles règles. (Pas de code, pas de tables — voir docs dédiés.)

---

## 0. Vue d'ensemble : pourquoi ce module est le cœur du produit

**Le problème métier :** une école doit garder les parents informés et joignables —
et le **prouver** (attestations, annonces, devoirs, photos). Sans outil, ça se disperse
entre papier, WhatsApp et appels téléphoniques : rien n'est tracé, rien n'est prouvable.

**Ce que fait Boti :** centraliser **tout** l'échange parents↔école dans un seul canal.

> **C'est pourquoi les parents ouvrent l'application.** Tous les autres modules
> (scolarité, finance, transport) existent en coulisse ; Communication est la
> **vitrine** que la famille voit chaque jour.

### Les 4 sous-fonctions et leur nature profonde

| # | Sous-fonction | Nature | Boucle de réponse ? |
|---|---------------|--------|---------------------|
| 1 | **Chats** (messages parent↔école) | Conversation | ✅ Oui (aller-retour) |
| 2 | **Demandes** (attestation, RDV…) | Tâche avec livrable | ✅ Oui (jusqu'à livraison) |
| 3 | **Contenus à valider** (devoirs / ressources / albums) | Publication contrôlée | ✅ Oui (validation interne) |
| 4 | **Notes internes** | Diffusion pure | ❌ Non (broadcast seul) |

**La clé pour tout comprendre :** ces 4 sous-fonctions sont en réalité **4 variantes
d'un même mécanisme** — un élément entre dans une **file d'attente**, change de
**statut**, et quitte la file quand quelqu'un l'a traité. Le tableau de bord ne fait
qu'afficher ces files avec un compteur.

---

## 1. Chats — messages parent↔école

### À quoi ça sert
Permettre à un parent de poser une question / signaler quelque chose **au sujet de son
enfant**, et à l'école d'y répondre. C'est la **boucle de communication à l'état pur**.

### Qui fait quoi
- **Parent** (mobile) : initie et lit les réponses.
- **Secrétariat / enseignant** (web) : lit et répond.

### Le workflow (pas à pas)

```
1. PARENT (mobile)  → ouvre l'app → choisit SON enfant → écrit un message
                          │
2. SYSTÈME           → crée ou met à jour un fil de discussion (ChatThread)
                       → marque le fil "NON RÉPONDU"
                          │
3. DASHBOARD (web)   → le fil apparaît dans la file "Messages non répondus"
                       avec : nom du parent, nom de l'élève, classe, extrait, heure
                          │
4. PERSONNEL (web)   → ouvre le fil → lit → RÉPOND
                          │
5. SYSTÈME           → statut devient "RÉPONDU / CLOS" → le fil QUITTE la file
                       → le parent reçoit une notification push
                          │
6. PARENT (mobile)   → voit la réponse (et peut relancer → retour à l'étape 1)
```

### Statuts d'un fil
`NON RÉPONDU` → `RÉPONDU` → (éventuellement) `CLOS`
Si le parent réécrit après une réponse → le fil **repasse "non répondu"** et revient
dans la file.

### Règles métier importantes
- **Portée stricte :** un fil est **toujours rattaché à UN élève**. Un parent de 2 enfants
  a 2 fils possibles ; il ne peut écrire que sur ses propres enfants.
- **Un seul fil par (parent × élève)** en général — pas un nouveau fil à chaque message,
  on continue la conversation existante.
- **Le compteur du dashboard = nombre de fils "non répondus"**, pas le nombre de messages.
- Côté staff, on peut **filtrer** par classe / statut / date (🔶 à confirmer).

### Connexions
- → **Scolarité** : le fil pointe vers un élève/une classe.
- → **Dashboard** : alimente la file "Messages non répondus".
- ↔ **Demandes** : une demande *arrive souvent* sous forme de message (voir §2).

---

## 2. Demandes — requêtes avec livrable (attestation, RDV…)

### À quoi ça sert
Gérer les **requêtes formelles** d'un parent qui attendent un **résultat concret** :
une attestation de scolarité, un rendez-vous, un duplicata de bulletin, etc.

### La distinction cruciale avec un chat
> Un **message** = une *conversation* (on discute, ça peut ne rien produire).
> Une **demande** = une *tâche tracée avec un livrable* (il y a un document/RDV à produire).

Une demande **arrive souvent comme un message** ("Bonjour, je voudrais une attestation"),
mais dès qu'on l'identifie, elle a **sa propre vie** et son propre suivi.

### Qui fait quoi
- **Parent** (mobile) : soumet la demande.
- **Secrétariat** (web) : la traite, produit le livrable, la clôt.

### Le workflow (pas à pas)

```
1. PARENT (mobile)   → soumet une demande (type : attestation, RDV…) [+ message libre]
                          │
2. SYSTÈME            → crée une Demande → statut "NON TRAITÉE"
                          │
3. DASHBOARD (web)    → apparaît dans la file "Demandes non traitées"
                          │
4. SECRÉTARIAT (web)  → prend la demande → statut "EN COURS"
                       → produit le livrable (génère l'attestation / planifie le RDV)
                          │
5. SECRÉTARIAT (web)  → remet le livrable au parent → statut "TRAITÉE"
                       → la demande QUITTE la file → parent notifié
```

### Statuts d'une demande
`NON TRAITÉE` → `EN COURS` → `TRAITÉE`
(et possiblement `REJETÉE` / `ANNULÉE` 🔶 à confirmer)

### Règles métier importantes
- Une demande a un **type** (attestation, rendez-vous, duplicata…) qui détermine le livrable.
- Elle reste dans la file **tant qu'elle n'est pas "traitée"** — c'est un engagement visible.
- Le **livrable** peut être un document généré (attestation) ou une action (RDV planifié).
- Traçabilité : qui a traité, quand → utile comme **preuve** (l'un des buts du module).

### Connexions
- → **Dashboard** : file "Demandes non traitées".
- → **Inscriptions / Scolarité** : une attestation de scolarité s'appuie sur l'inscription
  de l'élève (année + classe).
- ↔ **Chats** : point d'entrée fréquent d'une demande.

---

## 3. Contenus à valider — devoirs, ressources, albums

### À quoi ça sert
Permettre aux **enseignants de publier du contenu pédagogique** vers les parents
(devoirs à faire, ressources de cours, albums photos), **mais sous contrôle de la direction**.

### Le principe fondamental : le pattern « à valider »
> L'enseignant **PRODUIT** → la direction **VALIDE** → le parent **CONSULTE**.
> Le contenu ne saute **jamais** directement de l'enseignant au parent.

Ce pattern découle de la **hiérarchie des rôles** : la direction garde la main sur ce
qui est diffusé aux familles (qualité, ton, exactitude).

### Les 3 contenus suivent EXACTEMENT le même workflow
- **Devoir** (homework) — un travail à faire, lié à classe + matière + échéance.
- **Ressource** (document, vidéo, lien) — support de cours, lié à classe / matière.
- **Album** (photos) — souvenirs d'activité, avec une visibilité.

> C'est **un seul mécanisme réutilisé trois fois**, pas trois fonctionnalités séparées.
> Le concevoir une fois = il marche pour les trois.

### Qui fait quoi
- **Enseignant** (web/mobile) : crée le contenu.
- **Direction / admin** (web) : valide ou rejette.
- **Parent** (mobile) : consulte une fois publié.

### Le workflow (pas à pas)

```
1. ENSEIGNANT (web)  → crée un devoir / une ressource / un album
                       → lie à classe (+ matière + échéance selon le type)
                          │
2. SYSTÈME            → statut "EN ATTENTE DE VALIDATION"
                          │
3. DASHBOARD (web)    → apparaît dans la file "à valider"
                       (Devoirs à valider / Ressources à valider / Albums à valider)
                          │
4. DIRECTION (web)    → revoit le contenu → décide :
                          │
        ┌───────────────┴───────────────┐
        ▼                               ▼
   VALIDER                          REJETER
   → statut "PUBLIÉ"                → statut "REJETÉ"
   → visible aux parents (mobile)  → renvoyé à l'enseignant (corrige & resoumet)
   → parents notifiés              → retour à l'étape 1
```

### Statuts d'un contenu
`EN ATTENTE` → `PUBLIÉ` (validé) **ou** `REJETÉ` (renvoyé à l'auteur)

### Règles métier importantes
- Tant qu'un contenu est `EN ATTENTE` ou `REJETÉ`, **les parents ne le voient pas**.
- La validation est réservée à la **direction** (pas l'enseignant lui-même — il ne valide
  pas son propre contenu).
- Chaque contenu est **scopé à une classe** (donc visible uniquement aux parents de cette classe).
- Le **rejet renvoie à l'enseignant** pour correction, il ne supprime pas le contenu.

### Connexions
- → **Dashboard** : trois files "à valider" distinctes (devoirs / ressources / albums).
- → **Scolarité** : tout contenu est lié à une classe (et souvent une matière).
- → **App mobile** : destination finale une fois publié.

---

## 4. Notes internes — bulletin interne au personnel

### À quoi ça sert
Diffuser une **information interne au personnel uniquement** (programme d'examen,
procédure, consigne). Ex. réel : *« CE6 – Programme Examen Blanc n°1 »*.

### Ce qui la rend différente des 3 autres
> **Pas de boucle de réponse. Pas de validation. Pas de file à vider.**
> C'est de la **diffusion pure** (broadcast) : on publie, le staff lit, fin.

### Qui fait quoi
- **Direction** (web) : rédige et publie la note.
- **Personnel** (web) : lit (via le bloc "Note interne" du dashboard + "Lire plus").
- **Parents : NE LA VOIENT JAMAIS.** ⚠️ C'est interne au staff.

### Le workflow (pas à pas)

```
1. DIRECTION (web)  → rédige une note interne (titre, contenu, date)
                       → définit la visibilité = STAFF UNIQUEMENT
                          │
2. SYSTÈME           → publie la note
                          │
3. DASHBOARD (web)   → le bloc "Note interne" affiche la dernière note + lien "Lire plus"
                          │
4. PERSONNEL (web)   → lit la note (aucune action de retour attendue)
```

### Règles métier importantes
- **Visibilité = staff uniquement** — c'est la règle non négociable.
- Pas de statut de traitement (rien à "vider") → ce n'est pas une file, c'est un **affichage**.
- Sert souvent à diffuser des **infos pédagogiques** ciblées par niveau/classe en interne.

### Connexions
- → **Dashboard** : bloc "Note interne" (affichage, pas file de travail).

---

## 5. (Optionnel / inféré) Diffusion de masse — broadcast

> 🔶 **À confirmer dans l'UI réelle.** Probable mais non observé directement.

### À quoi ça sert
Envoyer un **message de masse** vers une **audience ciblée** (tous, une classe,
les parents, les enseignants) via **email / SMS / push**.

### Le workflow probable
```
1. ADMIN (web)   → rédige le message → choisit l'audience (tous / classe / parents…)
                   → choisit le canal (email / SMS / push)
                      │
2. SYSTÈME        → envoie à tous les destinataires de l'audience
                   → (s'appuie sur les modèles de communication du Paramétrage)
```

### Règles métier
- L'audience s'appuie sur la **structure Scolarité** (classes, parents).
- Les **modèles** (templates) viennent du module **Paramétrage**.

---

## 6. Le fil rouge : tout est une variante d'un même mécanisme

```
            ┌─────────────────────────────────────────────────┐
            │  UN ÉLÉMENT entre dans une FILE,                 │
            │  change de STATUT, et QUITTE la file             │
            │  quand quelqu'un l'a traité.                     │
            └─────────────────────────────────────────────────┘

  Chat      :  non répondu  ───réponse───►  répondu / clos
  Demande   :  non traitée  ──prise──► en cours ──livré──► traitée
  Contenu   :  en attente   ───valider──►  publié   (ou rejeté → auteur)
  Note int. :  (publié)      ── pas de file, juste un affichage ──
```

**Conséquence de conception :** si on modélise **une fois** la notion de
« file + statut + traitement + notification », elle se réutilise pour les chats,
les demandes et les 3 contenus. C'est l'économie centrale du module.

---

## 7. Qui voit quoi (récapitulatif des rôles dans Communication)

| Action | Direction | Secrétariat | Enseignant | Parent | Élève |
|--------|:--:|:--:|:--:|:--:|:--:|
| Lire & répondre aux chats | ✔ | ✔ | 🔶 | initie | — |
| Traiter les demandes | ✔ | ✔ | — | initie | — |
| Créer devoirs/ressources/albums | — | — | ✔ | consulte | consulte |
| Valider / rejeter le contenu | ✔ | 🔶 | — | — | — |
| Publier une note interne | ✔ | 🔶 | — | ❌ jamais | ❌ jamais |
| Diffusion de masse 🔶 | ✔ | 🔶 | — | reçoit | reçoit |

---

## 8. Synthèse en une phrase

> Le module **Communication** est la **boucle parent↔école** matérialisée :
> les parents (mobile) **initient** messages et demandes et **consomment** le contenu ;
> le personnel (web) **répond, traite et produit** ce contenu ; la direction **valide**
> avant diffusion ; et le **tableau de bord** rend tout ce travail visible sous forme
> de **files à vider**. Quatre sous-fonctions, **un seul mécanisme** (file + statut).

---

## Prochaines étapes possibles

- [ ] **Modèle de données** du module (tables ChatThread, Message, Demande, Contenu, Note…).
- [ ] **Écrans & UI** web (admin) + mobile (parent), champ par champ.
- [ ] Confirmer les points 🔶 (broadcast, statuts exacts, droits secrétariat) dans l'UI réelle.
