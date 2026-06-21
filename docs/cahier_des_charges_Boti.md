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

This is a comprehensive specification document. For the full content, please refer to the original file in the docs folder.
