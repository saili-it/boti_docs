# Lancer Boti avec Docker (démo)

Tout le projet (frontend, API, base de données PostgreSQL, stockage MinIO) tourne
dans Docker. **Rien d'autre à installer** que Docker Desktop.

## Prérequis (une seule fois)

1. Installer **Docker Desktop** : https://www.docker.com/products/docker-desktop/
   - Windows / Mac : télécharger et installer, puis **lancer Docker Desktop**.
2. Vérifier qu'il tourne (l'icône baleine est active dans la barre des tâches).

## Démarrer

Depuis le dossier du projet, ouvrir un terminal et lancer :

```bash
docker compose up --build
```

Le premier lancement prend quelques minutes (téléchargement des images +
construction). Les suivants sont rapides.

Quand vous voyez `🟢 Starting API on :3003` puis les logs de nginx, c'est prêt.

## Accéder à l'application

| Service              | URL                            |
| -------------------- | ------------------------------ |
| **Application**      | http://localhost:8080          |
| API (santé)          | http://localhost:3003/health   |
| Console MinIO        | http://localhost:9001          |

### Connexion

- **Email :** `admin@boti.test`
- **Mot de passe :** `admin123`

(Un établissement, des niveaux et une année scolaire sont créés automatiquement
au premier démarrage.)

## Arrêter

- Arrêter sans rien perdre : `Ctrl + C` dans le terminal, ou `docker compose stop`.
- Tout supprimer **y compris les données** : `docker compose down -v`.

## Redémarrer plus tard

```bash
docker compose up
```

(Pas besoin de `--build` si le code n'a pas changé. Les données saisies sont
conservées dans des volumes Docker.)

## En cas de souci

- **Un port est déjà utilisé** (8080 / 3003 / 5432 / 9000) : fermez le programme
  qui l'occupe, ou modifiez le port à gauche dans `docker-compose.yml`
  (`"8080:80"` → `"8090:80"` par ex.) puis relancez.
- **Repartir de zéro** (réinitialise la base) :
  ```bash
  docker compose down -v
  docker compose up --build
  ```
- **Voir les logs d'un service** : `docker compose logs backend` (ou `frontend`,
  `postgres`, `minio`).
