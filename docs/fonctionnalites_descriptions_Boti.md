# Boti School – Descriptions des fonctionnalités

> Référence complète : chaque fonctionnalité de la plateforme avec une description
> de 2-4 phrases (à quoi ça sert, qui l'utilise, ce qu'on y fait).
> Source : exploration réelle de la plateforme (`platform_resume_and_clone_guide.md`,
> 112 routes / 100 pages capturées). Les routes sont préfixées par `/p/{école}/admin/`.

---

## 🏛️ Module 1 — Foundation (Structure)

### Établissements / Sites / Comptes bancaires — `etablissements`
Définit l'identité physique de l'école : un ou plusieurs établissements, leurs sites/bâtiments, et les comptes bancaires rattachés. Un établissement peut s'étendre sur plusieurs sites (multi-locaux). C'est la racine de la hiérarchie sur laquelle tout le reste s'accroche.

### Niveaux — `niveaux`
Gère les 26 niveaux scolaires préchargés (Petite Section → 2BAC), regroupés en 4 cycles (Préscolaire, Primaire, Collège, Lycée). Les niveaux sont des données de référence standard (Massar) que l'école ajuste mais ne crée pas de zéro. Ils portent les règles partagées (programme, tarifs, statistiques) et regroupent les classes.

### Planification des inscriptions — `niveaux/planification`
Permet de fixer les objectifs d'inscription par niveau pour l'année suivante (combien d'élèves visés en CP, CE1…). Sert à préparer la rentrée et dimensionner les classes à créer. Utilisé par la direction en amont de la campagne d'inscription.

### Classes — `classes`
Gère les classes réelles (sections), définies par niveau + libellé de section (couleur) + année scolaire (ex. « CP RED »). C'est l'unité où l'élève est réellement affecté, avec une salle et un enseignant. La couleur est un simple label de section parallèle, pas une entité distincte.

### Génération des classes — `classes/generate`
Outil de création en masse des classes et de répartition automatique des élèves inscrits dans les sections. Liste les élèves inscrits à un niveau sans classe, puis les distribue (manuellement ou par répartition équilibrée). C'est le moment où l'« inscription au niveau » devient une « affectation en classe ».

### Groupes de classes — `classe_groupes`
Permet de définir des groupes transversaux ou internes aux classes (ex. pour un cours de langue où l'on sépare une classe en deux). C'est un découpage optionnel, utilisé seulement pour certaines activités. La majorité des cours se fait en classe entière sans groupe.

### Périodes — `periodes`
Configure le découpage de l'année en périodes : semestre OU trimestre, paramétrable par école (et potentiellement par cycle). Les notes et les bulletins sont rattachés à ces périodes. C'est une configuration dynamique posée en début d'année.

### Salles — `salles`
Inventaire des salles de cours, avec leur capacité et leur site de rattachement. Utilisées pour affecter un lieu à une classe et à l'emploi du temps. Configuration optionnelle mais utile pour la logistique.

### Vacances / jours fériés — `holidays`
Déclare le calendrier des congés et jours fériés de l'année scolaire. Sert de référence aux absences, à l'emploi du temps et aux plannings. Posé une fois en début d'année.

---

## 💬 Module — Communication

### Actualités / Posts — `contents`
Publie des actualités et annonces de l'école visibles par les familles sur l'app mobile. Chaque post suit ses Vues et son Engagement (qui l'a vu/ouvert). Sert à diffuser l'information générale de l'établissement.

### Événements — `contents/events`
Gère un calendrier d'événements (sorties, réunions, fêtes) avec une cible (audience) et un suivi des participants. Les parents voient les événements qui les concernent et peuvent y répondre. Trace les Vues et les participations.

### Devoirs — `contents/homeworks`
Permet aux enseignants de publier les devoirs avec date de remise, documents joints et cible (classe/niveau). Les parents et élèves consultent les devoirs sur l'app ; le système suit les remises. Passe par la file de validation avant publication aux familles.

### Ressources pédagogiques — `contents/ressources`
Partage de supports de cours (documents, vidéos, liens) liés à une classe, une matière et un enseignant. Les familles y accèdent depuis l'app après validation. Le système trace la date de publication, les documents et les vues.

### Albums photos / médias — `contents/albums`
Création d'albums photos d'activités scolaires, partagés avec une audience définie. Les parents revivent les moments de classe depuis l'app mobile. Suit le nombre de photos, le partage et les vues.

### Cahier de transmission — `cahier_transmission`
Carnet de liaison quotidien, spécifique au préscolaire, basé sur des rubriques et indicateurs configurables (repas, sieste, humeur…). L'enseignant renseigne chaque jour l'état de l'enfant pour les parents. Remplace le cahier papier de la maternelle.

### Objets perdus — `lostitems`
Registre des objets trouvés dans l'établissement, suivis jusqu'à leur restitution. Peut être lié à un élève si le propriétaire est identifié. Géré par le personnel d'encadrement.

### Messagerie familles — `messages`
Canal de discussion entre l'école et les familles (onglet Administration). Les parents initient depuis l'app ; le personnel répond depuis le web. C'est la boucle de communication parent↔école à l'état pur.

### Messagerie enseignants — `chats/teachers`
Messagerie interne entre enseignants (et avec l'administration). Sert à la coordination pédagogique au sein de l'équipe. Distincte de la messagerie avec les familles.

### Helpdesk — `helpdesk`
Gère les demandes et réclamations formelles (attestation, réclamation, requête) avec un état, un responsable et des dates d'ouverture/clôture. Contrairement à un simple message, c'est une tâche tracée avec un livrable attendu. Le secrétariat la traite jusqu'à résolution.

### Notes internes — `contents/internal_notes`
Diffuse des notes d'information réservées au personnel (programme d'examen, procédure, consigne). Visibles uniquement par le staff, jamais par les parents. Pure diffusion, sans boucle de réponse.

### SMS — `contents/sms`, `sms`
Envoi de SMS aux parents (notification d'absence, rappel, info urgente) avec journal de suivi (élève, GSM, raison, date, parent notifié). Complète l'app mobile pour les familles non équipées. Trace chaque envoi comme preuve de notification.

---

## 🎓 Module — Scolarité (Academics)

### Absences & discipline — `absences`
Saisie quotidienne des présences/absences/retards par classe et par séance, et journalisation des incidents de discipline. L'enseignant marque chaque élève ; les données alimentent les alertes et les SMS aux parents. C'est la donnée de base du suivi de fréquentation.

### Évaluations / Notes — `evaluations`
Création des évaluations (par Unité/Matière) et saisie des notes par élève. Définit les paramètres (type, période, coefficient, enseignant). Les notes alimentent les bulletins et les statistiques de résultats.

### Examens à valider — `evaluations/examens_temporaire`
File des évaluations saisies en attente de validation par la direction. Permet de revoir les notes avant de les verrouiller (Examen, Classe, Type, Semestre, Enseignant, Date). Une fois validées, les notes ne sont plus modifiables.

### Base d'élèves — `eleves`
Fiche permanente de chaque élève : identité, date de naissance, code Massar, photo, responsables, historique. Créée une fois, elle vit à travers les années. Filtrable par classe, statut et année.

### Emploi du temps — `cours`
Gestion du planning hebdomadaire par classe et par enseignant (jour, heure, salle, matière). Permet de créer, éditer et supprimer les créneaux. Consultable par les enseignants, parents et élèves.

### Jeux éducatifs / Quiz — `quiz`
Création de quiz interactifs liés à une matière ou une classe, avec questions, réponses et scoring. Assignés aux classes et joués par les élèves depuis l'app. Le système suit les résultats et la participation.

### Évaluation des compétences — `competences/comp_evaluation`
Évaluation par compétences (non acquis / en cours / acquis) en complément des notes chiffrées, surtout pour les jeunes niveaux. L'enseignant sélectionne classe + élève et saisit les niveaux atteints. S'appuie sur une grille de compétences définie en amont.

### Grille d'apprentissage — `learn`
Définit les grilles / listes de compétences par niveau ou matière, groupées en domaines. Sert de référentiel à l'évaluation des compétences. Éditable et réorganisable par la direction pédagogique.

### Enseignants — `enseignants`
Annuaire des enseignants avec leurs classes, matières et coordonnées (GSM). Permet de créer/éditer les profils et de les affecter aux classes/matières. Ce sont aussi des utilisateurs avec un login et des droits.

### Encadrants — `encadrants`
Annuaire du personnel non-enseignant (surveillants, assistants) avec leurs unités, niveaux et sites. Gère la surveillance, la discipline et les opérations. Comme les enseignants, ce sont des utilisateurs avec des droits limités à leur fonction.

### Familles / Parents — `parents`
Gestion des comptes parents (Nom, Compte app, GSM, Email, Enfants) liés à un ou plusieurs élèves. Ce lien est ce qui rend l'app mobile et la messagerie possibles. Le secrétariat crée et entretient ces comptes.

### Classes — `classes`
Vue de gestion des classes côté scolarité : composition (roster d'élèves), enseignant principal, salle. Permet de gérer la membership et d'archiver les classes en fin d'année. (Même entité que la Foundation, vue sous l'angle académique.)

---

## 📊 Module — Suivi & rapports

### Suivi scolaire — `suivi_scolaire`
Matrice de suivi pédagogique par classe (color-codée : CP BLUE, CP RED…) avec des compteurs de complétion (« x/22 »). Permet de voir d'un coup d'œil où en est chaque classe sur les saisies. Outil de pilotage pour la direction pédagogique.

### Dashboard pédagogique — `dashboard-pedagogique`
Rapport pédagogique agrégé par cycle et par niveau (Préscolaire → Lycée). Synthétise les indicateurs académiques pour la direction. Vue d'ensemble, lecture seule.

### Cahier journal — `suivi_scolaire/cahier_journal`
Journal de bord de l'enseignant retraçant le déroulé pédagogique de ses séances. Sert au suivi de l'avancement du programme et au contrôle par la direction. Renseigné par l'enseignant.

### Évolution des absences — `absence`
Vue analytique de l'évolution des absences dans le temps. Permet de repérer les tendances et les élèves à risque. Alimente les avertissements d'absence du tableau de bord.

### Actions de discipline — `disciplineactions`
Registre et suivi des actions disciplinaires prises (Personne, Type, Date, État). Permet d'historiser et de suivre le traitement des incidents. Utilisé par l'encadrement et la direction.

### Impression bulletins / relevés — `evaluations/impression`
Génération et impression des bulletins et relevés de notes par période. S'appuie sur les notes validées et verrouillées. Document officiel remis aux familles.

### Suivi RH — absences personnel — `rh/absences`
Suivi des absences des collaborateurs (personnel). Distinct des absences des élèves. Utilisé par la direction pour la gestion du personnel.

### Pointage — `rh/pointage`
Enregistrement et historique des pointages du personnel (Collaborateur, Date, Heure, Action). Alimenté par le scan badge/QR (« Mon Scan »). Sert au calcul des heures et au contrôle de présence du staff.

### Évaluation compétences du personnel — `mgmt_team_comptences/evaluations`
Appréciation/évaluation des compétences des collaborateurs (équivalent RH du suivi des compétences élèves). Permet d'évaluer la performance du personnel. Utilisé par le management.

### Journal des connexions — `connexions`
Journal des connexions à la plateforme (utilisateur, site, appareil, navigateur, source). Outil de sécurité et de traçabilité. Permet d'auditer les accès.

### Notifications — `notifs`
Centre de gestion/historique des notifications envoyées (push, app). Permet de suivre ce qui a été notifié aux utilisateurs. Vue de supervision.

### Journal d'audit — `actions`
Journal d'audit des actions effectuées dans le système (User / Action / Date). Trace les opérations sensibles (validations, modifications, suppressions). Essentiel pour la conformité et le débogage.

### Export Excel élèves — `export_excel/eleves`
Export de la base élèves au format Excel pour usage externe (inspection, reporting). Permet d'extraire les données filtrées. Outil pratique pour la direction et le secrétariat.

---

## 📝 Module — Suivi des inscriptions (Admissions)

### Suivi des inscriptions — `inscriptions`
Liste et suivi des inscriptions validées (Matricule, Élève, Niveau, Classe, Ancien établissement, Dates, État, Commentaire). Vue centrale de l'état des inscriptions de l'année. Permet de suivre chaque dossier élève.

### Demandes d'inscription — `inscriptions/request_inscriptions`
File des nouvelles demandes d'inscription (Nom, Site, Niveau, Adresse, Contact, Date). Point d'entrée des nouveaux élèves dans le tunnel d'admission. Traitées par le secrétariat/admissions.

### Demandes de réinscription — `inscriptions/request_reinscriptions`
File des demandes de réinscription des élèves existants pour l'année suivante (Élève, Niveau, Papa, Maman, Date naissance, Date demande). Gère le renouvellement des familles déjà présentes. Distincte d'une nouvelle inscription.

### Rapports d'inscription — `inscriptions/rapports`
Rapports d'admission par cycle et par niveau (nombre de demandes, taux de conversion). Pilote la performance de la campagne d'inscription. Vue analytique pour la direction.

### Demandes de départ — `departs/requests`
Gestion des départs d'élèves (Élève, Niveau, Classe, Motif, Date, Par). Trace les sorties d'effectif et leurs raisons. Boucle de fin du cycle de vie de l'élève.

### CRM prospects — `crm`
Suivi des prospects avant inscription (Prospect, Enfants, Dernière action, État, Source, Date, Par). Gère le tunnel commercial en amont de la demande d'inscription. Permet de relancer et convertir les familles intéressées.

---

## 🚌 Module — Transport

### Vue d'ensemble transport — `picks`
Tableau de bord du transport : véhicules, trajets, voyages, élèves affectés (ex. 12 véhicules, 374 élèves). Permet de configurer les lignes et d'affecter les élèves aux arrêts. Géré par le coordinateur transport.

### Borne / kiosque — `picks/borne`
Interface borne/kiosque pour le pointage transport (montée/descente des élèves). Sert au suivi en temps réel des trajets. Utilisée sur le terrain.

### Notifications transport — `picks/notifications`
Notifications liées au transport envoyées aux parents (Nature, Message, Élève, Parent). Informe les familles des événements de trajet (retard, arrivée…). Renforce la confiance des parents.

### Suivi des voyages — `picks/suivi_scolaire`
Journal des voyages effectués (Action, Date, Trajet, Élèves, Chauffeur/Assistant). Historise chaque trajet et ses passagers. Permet le contrôle et la traçabilité du transport.

---

## 💰 Module — Gestion financière

### Encaissements — `encaissements`
Enregistrement des paiements reçus des familles (espèces, chèque, virement, en ligne). Cœur du suivi des recettes. Lie chaque paiement à un élève et à un service facturé.

### Avoirs — `encaissements/avoirs`
Gestion des notes de crédit (avoirs) en faveur des familles (trop-perçu, annulation). Permet de régulariser les comptes. Utilisé par la comptabilité.

### Recouvrement — `encaissements/recouvrements`
Suivi des actions de recouvrement des impayés (Action, Élève, Parent, Collaborateur, Résultat, Date, Remarque). Organise les relances et trace leur issue. Outil de gestion des créances.

### Rapports financiers — `encaissements/rapport_financiers`
Rapports de synthèse financière (revenu par période, service, niveau). Pilotage de la santé financière de l'école. Vue analytique pour la direction et la comptabilité.

### Demandes de remise — `encaissements/discount_requests`
File des demandes de réduction/remise sur les frais. Permet de tracer et valider les remises accordées. Soumis à approbation.

### Dépenses — `depenses`
Suivi des dépenses de l'école (Dépense, Rubrique, Montant, Prestataire, Mode paiement, Dates, Fichiers). Couvre la sortie d'argent en regard des recettes. Permet le suivi budgétaire.

### Vacations / paie enseignants — `rh/vacations`
Gestion des vacations et de la paie des enseignants vacataires (Séance, Professeur, Mode paiement, Classe, Durée, État). Calcule la rémunération à la séance. Lien entre RH et finance.

---

## 🧩 Module — Autres modules

### Wallet élève — `wallet`
Porte-monnaie électronique de l'élève (Type transaction, Status, Montant, Date). Sert aux achats internes (cantine, boutique) sans espèces. Rechargé par les parents.

### Boutique — `shop`
Boutique/shop de l'école (fournitures, uniformes, etc.). Permet la vente d'articles aux familles. Peut s'articuler avec le wallet et la finance.

### RC — Responsabilité Civile — `rc`
Registre des incidents de responsabilité civile (Personne, Type, Date, Lieu, État). Trace les accidents et leurs suites. Important pour les assurances et le suivi juridique.

### Infirmerie — `infirmerie`
Journal de l'infirmerie (Référence, Personne, Lieu, Date, Traitement, Retour à, État). Enregistre les passages et soins prodigués aux élèves. Permet le suivi médical et l'information des parents.

### Tâches — `taches`, `ti_taches`
Gestion des tâches internes assignées au personnel (à faire / en cours / fait), avec échéances et priorités. Surfacées dans le bloc « Dernières tâches » du tableau de bord. Organise le travail de l'équipe.

### Catégorisation des élèves — `categorisations`
Permet de catégoriser/étiqueter les élèves selon des critères propres à l'école. Sert au ciblage, au filtrage et aux statistiques. Configuration transversale.

### Utilisateurs — `utilisateurs`
Gestion des comptes utilisateurs (User, GSM, Fonctions). Permet de créer/éditer les accès et d'attribuer les fonctions (rôles). Base du contrôle d'accès.

### Archivages — `archivages`
Gestion de l'archivage des données (élèves, classes, années passées). Permet de conserver l'historique en lecture seule. Nettoie l'espace de travail courant.

### Collaborateurs — `rh/collaborateurs`
Annuaire RH du personnel (tous types : enseignants, encadrants, admin). Centralise les infos de contrat et de contact. Source des comptes utilisateurs et du pointage.

---

## ⚙️ Module — Paramétrage (Configuration)

### Pédagogie

**Programmation** — `programmation`
Définit les coefficients des matières, y compris le mapping vers les coefficients Massar (double coefficient interne/officiel). Règle de calcul des moyennes et bulletins. Configuration pédagogique centrale.

**Matières** — `matieres`
Catalogue des matières enseignées (185 dans le tenant exploré), avec leurs propriétés. Reliées aux unités et aux coefficients. Référentiel de base de l'évaluation.

**Unités** — `unites`
Regroupements de matières (92 unités), avec labels FR/AR/Massar, couleur et support RTL (arabe). Structurent l'organisation des matières et des bulletins. Données de configuration pédagogique.

**Disciplines (unités)** — `unites/disciplines`
Sous-découpage disciplinaire des unités. Affine la structure pédagogique. Configuration avancée.

**Niveaux / Salles / Groupes / Périodes** — `niveaux`, `salles`, `classe_groupes`, `periodes`
Voir Module Foundation — ces écrans sont aussi accessibles depuis le paramétrage. Ils constituent la structure de référence.

### Compétences

**Compétences** — `competences`
Matrice de référence des compétences pédagogiques. Sert de base à l'évaluation par compétences des élèves. Définie par la direction pédagogique.

**Niveaux de maîtrise** — `competences/niveaux_maitrise`
Définit l'échelle de maîtrise (ex. non acquis / en cours / acquis). Utilisée pour noter chaque compétence. Paramétrable selon l'école.

**Compétences du personnel** — `mgmt_team_comptences`
Référentiel parallèle pour évaluer les compétences des collaborateurs (RH). Équivalent staff du système de compétences élèves. Utilisé par le management.

### Finance

**Types d'encaissement** — `encaissementtypes`
Configure les Services facturables, la Grille tarifaire, les Remises et les Motifs. Définit ce qui est facturé et à quel prix. Socle de la facturation.

**Banques** — `banques`
Référentiel des banques utilisées pour les paiements. Sert à qualifier les encaissements (chèques, virements). Configuration financière.

**Établissements / Comptes bancaires** — `etablissements`
Voir Foundation — onglet Comptes bancaires pour la configuration financière de l'établissement. Lie l'identité de l'école à ses comptes.

### Discipline

**Types de discipline** — `disciplinetypes`
Catalogue des types d'incidents disciplinaires. Standardise la saisie de la discipline. Configuré par l'école.

**Nature des actions** — `type_actions_nature`
Définit la nature des actions disciplinaires possibles (avertissement, exclusion…). Cadre les suites données aux incidents. Configuration.

**Cadeaux / récompenses** — `cadeaux`
Configure les récompenses positives liées à la discipline (renforcement positif). Complément des sanctions. Approche pédagogique de la discipline.

### Autres configurations

**Rubriques & indicateurs de transmission** — `transmission/rubriques`, `transmission/indicateurs`
Paramètre le cahier de transmission du préscolaire (rubriques : repas, sieste… ; indicateurs). Définit ce que l'enseignant renseigne chaque jour. Spécifique à la maternelle.

**Profiling / questionnaires** — `profiling`
Crée des questionnaires de profilage (élèves, familles). Sert à collecter des infos structurées. Configuration flexible.

**Types de suivi / particularités / rapports** — `type_suivi/particularite`, `type_suivi/rapports`
Définit les types de suivi particulier (besoins spécifiques, particularités) et leurs rapports. Permet un suivi individualisé. Configuration pédagogique.

**Documents / Autorisations** — `settings/documents`
Gère les modèles de documents et les autorisations requises (attestations, autorisations parentales). Standardise les pièces officielles. Lié au helpdesk et aux inscriptions.

**Demandes & réclamations (config)** — `helpdesk/demandes-reclamations`
Paramètre les types de demandes/réclamations gérés par le helpdesk. Cadre le traitement des requêtes. Configuration du module Communication.

**Motifs de départ** — `depart_motifs`
Catalogue des motifs de départ d'élève. Standardise la saisie des départs. Alimente les statistiques de rétention.

**Motifs d'appréciation** — `appreciations_motifs`
Référentiel des appréciations utilisables sur les bulletins/suivis. Harmonise les commentaires. Configuration pédagogique.

**Thèmes de chat** — `chats_themes`
Définit les thèmes/catégories de conversation avec les familles. Aide à classer et router les messages. Configuration du module Communication.

**Vacances / jours fériés** — `holidays`
Voir Foundation — calendrier des congés. Accessible depuis le paramétrage.

---

## 🔄 Les 7 patterns transverses (présents dans tous les modules)

### 1. CRUD-grid
Presque chaque écran suit le même schéma : barre de filtres → tableau → actions par ligne (voir/éditer/supprimer) → modal/formulaire. Un seul composant data-grid générique + config par entité couvre tout le système.

### 2. File de validation / modération
Le contenu soumis (devoir, ressource, album, examen…) reste en attente jusqu'à validation par un admin. Nécessite un statut (brouillon/en attente/validé/rejeté) sur la plupart des contenus. Le tableau de bord surface « X à valider ».

### 3. Ciblage (Cible)
Les contenus (événements, devoirs, ressources, SMS) ciblent une audience : niveau → classe → groupe → individu. Nécessite un modèle d'audience polymorphe réutilisable. Détermine qui voit quoi.

### 4. Vues & Engagement
Chaque contenu publié trace qui l'a vu/ouvert (Vues + Engagement par destinataire). Nécessite une table de liaison de lectures. Donne à l'école la preuve que l'info a été reçue.

### 5. Audit partout
Toutes les actions et connexions sont journalisées (`actions` + `connexions`). Nécessite un middleware d'audit global. Essentiel pour la sécurité et la conformité.

### 6. Multi-site dans le tenant
Les entités sont rattachées à un ou plusieurs sites. Nécessite un `site_id` sur la plupart des tables (nullable quand le site est implicite). Permet de gérer un groupe scolaire multi-locaux.

### 7. Intégration Massar
Spécificité marocaine : code Massar par élève, double coefficient (interne vs Massar), export des notes vers le système national. À concevoir comme une intégration enfichable. Critique pour la conformité réglementaire.
