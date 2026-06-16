# Boti School – Fonctionnalités par Module

> Liste concrète des fonctionnalités (actions possibles) dans chaque module.
> Légende : ✅ confirmé (vu dans l'UI/URL) · 🔶 inféré (probable, à confirmer).

---

## 1. Tableau de bord (Dashboard)

**Rôle :** Vue de pilotage — surface le travail en attente, ne stocke rien.

**Fonctionnalités :**
- ✅ Afficher l'**alerte code Massar** (nombre d'élèves sans code + lien vers la liste)
- ✅ Onglet **Messages non répondus** (compteur + liste + accès au chat)
- ✅ Onglet **Devoirs à valider** (liste à approuver)
- ✅ Onglet **Ressources à valider**
- ✅ Onglet **Albums à valider**
- ✅ Onglet **Demandes non traitées**
- ✅ Onglet **Absences du mois**
- ✅ Onglet **Disciplines du mois**
- ✅ Onglet **Évaluations du mois** (compteur)
- ✅ Onglet **Objets perdus**
- ✅ Bloc **Note interne** (dernière note + « Lire plus »)
- ✅ Bloc **Dernières tâches** (tâches de l'utilisateur)
- ✅ Bloc **Avertissement des absences** (compteur + cas critique + « Consulter la liste »)
- ✅ Bloc **Connexions application mobile** (utilisateurs actifs)
- ✅ Bloc **Anniversaires** (aujourd'hui + à venir, liens profils)
- ✅ **Recherche rapide** « Trouver un élève » (barre du haut)

---

## 2. Communication

**Rôle :** Gérer la relation parents↔école et diffuser les contenus pédagogiques.

**Fonctionnalités :**

**Chats / Messages**
- ✅ Lister les conversations (par parent / élève / classe)
- ✅ Ouvrir une conversation et **répondre**
- 🔶 Changer le statut (répondu / clos)
- 🔶 Filtrer par statut, classe, date
- 🔶 Notifier le parent (push mobile)

**Demandes (requests)**
- 🔶 Lister les demandes (attestation, rendez-vous…)
- 🔶 Traiter une demande (générer document / planifier RDV)
- 🔶 Changer le statut (non traitée → en cours → traitée)

**Devoirs (homework)**
- 🔶 Créer / éditer / supprimer un devoir
- 🔶 Lier à classe + matière + date d'échéance
- 🔶 **Valider / rejeter** (file « à valider »)
- 🔶 Publier vers les parents

**Ressources pédagogiques**
- 🔶 Ajouter une ressource (document, vidéo, lien)
- 🔶 Lier à classe / matière
- 🔶 Valider / rejeter / publier

**Albums photos**
- 🔶 Créer un album, ajouter des photos
- 🔶 Définir la visibilité
- 🔶 Valider / rejeter / publier

**Notes internes**
- ✅ Créer une note interne (titre, contenu, date)
- ✅ Afficher / consulter (« Lire plus »)
- 🔶 Définir la visibilité (staff uniquement)

**Diffusion (broadcast)**
- 🔶 Envoyer un message de masse (email / SMS / push)
- 🔶 Cibler une audience (tous / classe / parents / enseignants)

---

## 3. Scolarité

**Rôle :** Gérer toute la vie scolaire de l'élève.

**Fonctionnalités :**

**Élèves (Base d'élèves)**
- ✅ Lister / filtrer les élèves (classe, statut, année)
- ✅ Voir la fiche détaillée d'un élève
- ✅ Créer un nouvel élève
- ✅ Éditer (contact, santé, scolarité)
- ✅ Archiver / désactiver
- ✅ Liste des élèves **sans code Massar** + édition du code

**Classes / niveaux / groupes**
- ✅ Créer / configurer une classe (nom, niveau, capacité, année)
- ✅ Assigner enseignant principal + staff
- ✅ Gérer la composition (liste des élèves)
- ✅ Archiver en fin d'année

**Enseignants**
- ✅ Lister / créer / éditer les profils enseignants
- ✅ Affecter aux classes et matières
- ✅ Gérer le statut (actif / archivé)

**Encadrants**
- ✅ Lister / créer / éditer le personnel non-enseignant
- ✅ Assigner des rôles (surveillance, admin…)
- ✅ Gérer le statut de travail

**Familles / Parents**
- ✅ Lister les familles / parents
- ✅ Créer un compte parent + lier aux élèves
- ✅ Éditer contacts / préférences de communication
- ✅ Voir les enfants associés

**Matières**
- 🔶 Créer / éditer les matières (nom, coefficient, niveau)

**Emploi du temps**
- ✅ Gérer le planning par classe / enseignant
- ✅ Définir les créneaux (jour, heure, salle, matière)
- ✅ Éditer / supprimer une entrée
- 🔶 Dupliquer un emploi du temps

**Absences & discipline**
- ✅ Filtrer par classe et date
- ✅ Afficher la liste des élèves de la classe
- ✅ Saisir le statut de présence (présent / absent / retard / justifié)
- ✅ Enregistrer une action de discipline pour un élève
- ✅ Sauvegarder / mettre à jour la session
- ✅ Consulter les **absences successives** (avertissements)

**Évaluations & notes**
- ✅ Créer une évaluation (classe + matière)
- ✅ Définir les paramètres (date, coefficient, type)
- ✅ Saisir les notes par élève
- ✅ Éditer / supprimer évaluation et notes

**Évaluations à valider**
- ✅ Lister les évaluations en attente
- ✅ Revoir les notes saisies
- ✅ Valider ou rejeter / renvoyer
- ✅ **Verrouiller** les notes après validation

**Compétences**
- ✅ Sélectionner classe + élève
- ✅ Saisir les niveaux de compétence (non acquis / en cours / acquis)
- ✅ Sauvegarder / mettre à jour
- 🔶 Générer un rapport de compétences par élève

**Grille d'apprentissage**
- ✅ Définir les grilles / listes de compétences (par niveau / matière)
- ✅ Grouper les compétences en domaines
- ✅ Éditer / réorganiser
- 🔶 Associer aux classes / curricula

**Jeux éducatifs / Quiz**
- ✅ Créer un quiz / jeu lié à une matière / classe
- ✅ Définir questions, réponses, scoring
- ✅ Assigner aux classes
- ✅ Voir les résultats / participation

**Tâches internes**
- ✅ Créer une tâche pour le staff
- ✅ Assigner (utilisateur, échéance, priorité)
- ✅ Mettre à jour le statut (à faire / en cours / fait)
- ✅ Filtrer par assigné / statut / module

---

## 4. Suivi et rapports

**Rôle :** Analyser les données (lecture seule, ne crée rien).

**Fonctionnalités :**
- 🔶 Générer des rapports de **fréquentation** (absences, retards, avertissements)
- 🔶 Générer des **statistiques de résultats** (notes, moyennes, taux de réussite)
- 🔶 Générer des **rapports de discipline**
- 🔶 Filtrer par classe / niveau / matière / enseignant / période
- 🔶 **Exporter** (PDF / Excel)
- 🔶 Sauvegarder des **rapports favoris** / définitions

---

## 5. Suivi des inscriptions

**Rôle :** Gérer le pipeline d'admission des nouveaux élèves.

**Fonctionnalités :**
- 🔶 Créer / recevoir une **demande d'inscription**
- 🔶 Suivre le **statut** (en attente / acceptée / refusée / en cours)
- 🔶 Gérer les **documents requis** (vérification de complétude)
- 🔶 Associer / planifier le **code Massar**
- 🔶 **Décision** d'admission (accepter / refuser)
- 🔶 **Affecter** à une promotion + classe
- 🔶 **Convertir** une candidature acceptée en élève + inscription
- 🔶 Gérer les **frais d'inscription** (si couplé finance)
- 🔶 Rapports d'inscription (nombre de demandes, taux de conversion)

---

## 6. Transport

**Rôle :** Gérer le transport scolaire.

**Fonctionnalités :**
- 🔶 Configurer les **lignes de transport** (trajet, horaires, chauffeur, capacité)
- 🔶 Définir les **arrêts** (stops)
- 🔶 **Affecter les élèves** aux lignes / arrêts
- 🔶 Gérer le **personnel transport** (chauffeurs, accompagnateurs)
- 🔶 Suivre la **présence / incidents** transport
- 🔶 **Imprimer les listes** pour les chauffeurs
- 🔶 Suivre les **paiements transport** (lien finance)
- 🔶 Rapports de présence transport

---

## 7. Gestion financière

**Rôle :** Gérer les frais, factures et paiements.

**Fonctionnalités :**
- 🔶 Définir la **tarification** (par niveau / service : scolarité, transport, cantine, activités)
- 🔶 **Générer les factures** (par élève / famille, périodique)
- 🔶 **Enregistrer les paiements** (espèces, chèque, virement, en ligne)
- 🔶 Gérer paiements **partiels** et soldes
- 🔶 Suivre les **impayés** et envoyer des relances
- 🔶 Produire des **rapports financiers** (revenu par période / service / niveau)

---

## 8. Autres modules

**Rôle :** Services complémentaires.

**Fonctionnalités :**

**Objets perdus** ✅
- 🔶 Enregistrer un objet trouvé (description, date, lieu)
- 🔶 Suivre le statut (non réclamé / restitué)
- 🔶 Lier à un élève si connu

**Cantine / restauration** 🔶
- 🔶 Gérer les abonnements repas
- 🔶 Suivre la présence cantine
- 🔶 Facturation cantine

**Activités parascolaires / clubs** 🔶
- 🔶 Créer des activités / clubs
- 🔶 Inscrire les élèves
- 🔶 Facturation activités

**Stock / matériel, bibliothèque** 🔶
- 🔶 Gestion d'inventaire / prêts de livres

---

## 9. Paramétrage

**Rôle :** Configurer les règles et la structure du système.

**Fonctionnalités :**
- 🔶 Configurer l'**établissement / groupe scolaire** (identité, contacts, logo)
- 🔶 Gérer les **années scolaires / périodes** (créer la promotion, définir les termes)
- 🔶 Gérer les **utilisateurs et rôles** (permissions)
- 🔶 Configurer **matières / coefficients / barèmes** (règles de notation)
- 🔶 Définir les **modèles de communication** (SMS / email / push)
- 🔶 Configurer les **intégrations** (passerelles de paiement, services externes)

---

## 10. User / HR menu (haut-droite)

**Rôle :** Compte personnel + pointage du personnel.

**Fonctionnalités :**
- ✅ **Mon Profil** : voir / éditer ses infos, photo, rôle
- 🔶 Changer mot de passe / langue
- ✅ **Pointage** : consulter l'historique de pointage (date, heure, type)
- ✅ **Mon Scan** : scanner badge / QR → créer une entrée pointage (IN/OUT)
- ✅ **Se déconnecter** : fermer la session

---

## Le pattern transversal à retenir

Beaucoup de fonctionnalités suivent le **même workflow « à valider »** :
**Créer → en attente → Valider/Rejeter → Publier.**
On le retrouve dans : devoirs, ressources, albums, demandes, évaluations, inscriptions.
→ C'est **un seul mécanisme réutilisé**, pas plusieurs fonctionnalités séparées.
