# Boti School – Niveaux, Classes & Groupes (explication)

> Document pédagogique : comprendre **quand** utiliser niveau vs classe vs groupe,
> **pourquoi** les trois existent, illustré avec les **données réelles** du système.

---

## 1. L'idée centrale

Pensez à des **poupées russes** : chacune contient la suivante.

```
NIVEAU (level)          →  ex. "CM1", "Grande Section", "2BAC"
   └── CLASSE (class)   →  ex. "CM1 Red", "GS GREEN"   (= une division du niveau)
         └── GROUPE     →  ex. "CM1 Red - Groupe A"     (= un sous-ensemble d'une classe)
```

| Concept | Répond à la question… | C'est quoi | Qui s'en sert |
|---------|----------------------|------------|---------------|
| **Niveau** | « À quel **stade du programme** est l'élève ? » | Une **catégorie** (regroupe des classes) | Direction, rapports, tarification |
| **Classe** | « Avec **qui et quel prof** passe-t-il sa journée ? » | L'**unité réelle** où l'élève est inscrit | Le quotidien : appel, notes, bulletins |
| **Groupe** | « Pour **CE cours précis**, dans quel petit groupe ? » | Un **découpage optionnel** d'une classe | Un prof, pour un cours particulier |

> **La phrase à retenir :**
> Le **niveau REGROUPE** des classes. Le **groupe DÉCOUPE** une classe.
> La **classe est au milieu** — c'est le seul endroit où l'élève est vraiment « inscrit ».

---

## 2. L'analogie de l'immeuble 🏠

```
NIVEAU  = l'étage          → "le 3ème étage"  (une catégorie, pas des gens)
CLASSE  = l'appartement    → "Apt 3A"         (des habitants précis y vivent)
GROUPE  = la colocation    → "les 2 du fond"  (un sous-groupe, pour partager une corvée)
```

- On **habite** dans un appartement (= classe), pas « dans un étage ».
- L'étage (= niveau) sert à **dire où est l'appartement** et à regrouper les apparts similaires.
- La colocation (= groupe) ne sert que pour **une tâche précise**, pas pour vivre.

---

## 3. Le test infaillible : « Peut-on faire l'appel ici ? »

C'est le meilleur moyen de ne jamais les confondre.

| Élément | Peut-on faire l'appel / mettre des notes ? | C'est quoi |
|---------|:--:|------------|
| `GS` (Grande Section) | ❌ Non | un **niveau** (étage / catégorie) |
| `GS GREEN` | ✅ **Oui** | une **classe réelle** (appartement) |
| `GS WHITE` | ✅ **Oui** | une **classe réelle** (appartement) |
| `GS BLUE` | ✅ **Oui** | une **classe réelle** (appartement) |

> **Si on peut y faire l'appel → c'est une classe. Sinon → c'est juste un niveau.**

---

## 4. Données réelles du système Boti

Chaque classe = **`NIVEAU` + `COULEUR`**. La couleur distingue plusieurs classes du même niveau.

**40 classes réparties sur 16 niveaux :**

| Cycle | Niveau | Classes réelles | Nb |
|-------|--------|-----------------|-----|
| **Maternelle** | Petite Section (PS) | PS WHITE | 1 |
| | Moyenne Section (MS) | MS WHITE, MS BLUE | 2 |
| | Grande Section (GS) | GS GREEN, GS WHITE, GS BLUE | 3 |
| **Primaire** | CP | CP BLUE, CP RED, CP WHITE, CP GREEN | 4 |
| | CE1 | CE1 SILVER, GREEN, RED, WHITE, BLUE | 5 |
| | CE2 | CE2 WHITE, BLUE, GREEN, RED | 4 |
| | CM1 | CM1 WHITE, GREEN, RED, BLUE | 4 |
| | CM2 | CM2 WHITE, GREEN, BLUE | 3 |
| | CE6 *(=6e)* | CE6 WHITE, BLUE | 2 |
| **Collège** | 1AC | 1AC WHITE, BLUE, GREEN | 3 |
| | 2AC | 2AC WHITE, BLUE | 2 |
| | 3AC | 3AC WHITE, BLUE | 2 |
| **Lycée** | TCS *(Tronc Commun)* | TC WHITE, TC BLUE | 2 |
| | 1BAC | 1BAC-MAT, 1BAC S-EXP | 2 |
| | 2BAC | 2BAC PC | 1 |

**Liste officielle des 16 niveaux :**
Petite Section, Moyenne Section, Grande Section, CP, CE1, CE2, CM1, CM2, CE6, 1AC, 2AC, 3AC, TCS-F, 1B-MAT, 1B-EXP-F, 2B-SP-F.

---

## 5. Trois points importants révélés par les données réelles

### 5.1 Le niveau est au DÉBUT du nom de la classe

`CM1 Red` → le système doit comprendre que `CM1` = le niveau et `Red` = la couleur.
C'est pourquoi il faut **deux champs séparés** en base : sinon impossible de dire
« toutes les classes du CM1 ».

### 5.2 Au lycée, le suffixe encode la FILIÈRE, pas une couleur ⚠️

- `1BAC-MAT` = 1ère BAC, filière **Math**
- `1BAC S-EXP` = 1ère BAC, filière **Sciences Expérimentales**
- `2BAC PC` = 2ème BAC, filière **Physique-Chimie**

→ La règle « Niveau + Couleur » devient « **Niveau + (Couleur OU Filière)** » à partir du lycée.
C'est une subtilité réelle de l'établissement à documenter.

### 5.3 Les libellés ne sont pas propres (à normaliser) 🧹

Repéré dans les données brutes :
- **Espaces en trop** : `"MS WHITE "`, `"GS  White"` (double espace), `"CE2 WHITE "`
- **Casse incohérente** : `"CP BLUE"` vs `"CM1 Green"` vs `"CE2 Blue"`
  (parfois MAJUSCULES, parfois Capitalisée)

→ Pas grave aujourd'hui, mais source de bugs en base (filtres, tris, comparaisons). **À nettoyer.**

---

## 6. Pourquoi le système a BESOIN des trois

Chacun débloque une fonction que les autres ne peuvent pas faire :

- **Sans niveau** → impossible de dire « tarif du CM1 = X dh », « moyenne de tout le CM1 »,
  « programme du CM1 ». On répéterait l'info sur chaque classe.
- **Sans classe** → impossible de faire l'appel, mettre des notes, éditer un bulletin.
  Le niveau est trop large (60 élèves), l'élève seul trop étroit.
- **Sans groupe** → impossible de gérer un cours de langue où on sépare la classe en deux.
  On devrait créer de fausses classes, ce qui casserait les bulletins.

---

## 7. Implication pour le modèle de données

```
Table  NIVEAU                          Table  CLASSE
┌────┬──────────┬──────────┐           ┌────┬─────────────┬───────────┬───────────┐
│ id │ libellé  │ ordre    │           │ id │ libellé     │ niveau_id │ couleur   │
├────┼──────────┼──────────┤           ├────┼─────────────┼───────────┼───────────┤
│ 5  │ CM1      │ 8        │◄──────────│ 127│ CM1 Red     │ 5         │ Red       │
│ 5  │ CM1      │          │◄──────────│ 125│ CM1 White   │ 5         │ White     │
│ 14 │ 1BAC     │ 14       │◄──────────│ 146│ 1BAC-MAT    │ 14        │ MAT (fil.)│
└────┴──────────┴──────────┘           └────┴─────────────┴───────────┴───────────┘
   (le champ "ordre" trie               (la classe POINTE vers son niveau via niveau_id)
    PS avant CM1 avant 2BAC)
```

> **Le champ `ordre` est important** : sans lui, le tri est alphabétique et place
> `2BAC` avant `CE1`, ce qui n'a aucun sens pédagogique. Avec `ordre`, on garde
> l'ordre naturel : PS → MS → GS → CP → … → 2BAC.

Rappel du scoping : un élève n'est pas « dans une classe » dans l'absolu, il est
**inscrit dans une classe pour une année donnée** (table **Inscription** :
`élève_id`, `classe_id`, `promotion_id`). Tout (absences, notes, factures) s'accroche
à cette inscription annuelle.

---

## 8. Récapitulatif visuel

```
       tarif, programme, "moyenne CM1"  ← infos portées par le NIVEAU
                        │
                    ┌── NIVEAU : CM1 ──┐              ← catégorie (regroupe)
                    │                  │
              CLASSE: CM1 Red    CLASSE: CM1 White    ← inscription réelle (le pivot)
              [28 élèves]        [27 élèves]
                    │
         appel ✓ notes ✓ bulletin ✓ emploi du temps ✓
                    │
        ┌──── seulement en cours d'anglais ────┐
     GROUPE A (14)                        GROUPE B (14) ← découpe ponctuelle (optionnel)
```

> **En une phrase :** le **niveau** regroupe les classes et porte les règles
> (tarif, programme, statistiques) ; la **classe** est l'unité où l'élève est inscrit
> et où se fait tout le travail quotidien ; le **groupe** est un découpage optionnel
> de la classe, utilisé seulement pour certains cours.
