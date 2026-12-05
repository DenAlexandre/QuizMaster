# Déploiement — `quizmaster.geekinfo.org`

Déploiement de QuizMaster sur un serveur Linux, en **Docker**, géré via
**Portainer**. La stack est minimale : **`db` + `backend`**. Le backend sert à la
fois l'**API / Socket.IO** et les **3 fronts web** (board, master, player) en
statique, **choisis selon le sous-domaine** — donc **pas de nginx**. Le tunnel
Cloudflare (`cloudflared`), géré à part, route **tous** les sous-domaines vers le
backend publié sur le **port 4002** de l'hôte.

| Sous-domaine | Servi par le backend |
|--------------|----------------------|
| `quizmaster.geekinfo.org` | API REST + Socket.IO |
| `quizmaster-board.geekinfo.org` | écran (board) |
| `quizmaster-master.geekinfo.org` | animateur (master) |
| `quizmaster-player.geekinfo.org` | joueur (player) |

> Tous pointent vers le **même** service `backend:4002`. Le backend renvoie le bon
> front selon le `Host` (variables `BOARD_HOST` / `MASTER_HOST` / `PLAYER_HOST`).

## Vue d'ensemble

```
                 Internet (HTTPS/WSS)
                        │
             ┌──────────▼───────────┐
             │   Cloudflare Edge     │  TLS + DNS (*.geekinfo.org)
             └──────────┬───────────┘
                        │  tunnel chiffré (sortant)
   ┌────────────────────▼───────────────────────────────┐  Serveur Linux + Docker
   │  ┌───────────────┐   4 sous-domaines → un seul port │
   │  │  cloudflared  │──────────────┐                   │
   │  └───────────────┘              │ http://<srv>:4002 │
   │                        ┌────────▼────────┐  ┌──────┐│
   │                        │ backend :4002   │─▶│  db  ││
   │                        │ API + fronts    │  │  pg  ││
   │                        │ (public/board,  │  └──────┘│
   │                        │  master,player) │          │
   │                        └─────────────────┘          │
   │                 stack "quizmaster" (db + backend)   │
   └──────────────────────────────────────────────────────┘
```

- **cloudflared** (déjà déployé, hors stack) → route chaque sous-domaine vers
  `http://<serveur>:4002`.
- **backend** (NestJS) écoute sur **4002** : API REST, Socket.IO, et sert les
  fronts statiques (`public/<role>`) selon le Host.
- **db** PostgreSQL, joint en interne (`db:5432`), volume Docker. **Aucun port publié.**
- **TLS** assuré par Cloudflare ; **WebSocket** supporté nativement.

## Prérequis

- Un serveur Linux avec **Docker** + **Portainer**.
- Le domaine **`geekinfo.org`** géré dans Cloudflare (DNS actif).
- Un **tunnel Cloudflare + service cloudflared déjà en place** (géré à part).
- L'image backend (qui **embarque les 3 fronts**) sur un registre — par défaut
  `ghcr.io/denalexandre/quizmaster-backend:latest`, produite par le workflow
  GitHub **« Build Backend »**.

---

## Étape 1 — Image du backend (+ fronts)

GitHub → **Actions → Build Backend → Run workflow**, cocher **`push_image`**.
L'image construite (via `deploy/backend-fronts.Dockerfile`) contient le backend
**et** les 3 fronts, et est poussée sur `ghcr.io/denalexandre/quizmaster-backend:latest`.

> **Visibilité GHCR** : par défaut le *package* est privé. Le plus simple est de
> le passer en **Public**. Sinon voir *Dépannage → GHCR privé*.

**Alternative sans registre** : remplacer dans le compose
`image: ghcr.io/...` par
`build: { context: .., dockerfile: deploy/backend-fronts.Dockerfile }`
et déployer via la méthode **Repository** de Portainer.

---

## Étape 2 — Déployer la stack dans Portainer

1. **Stacks → Add stack**, nom : `quizmaster`.
2. **Web editor** : coller le contenu de **`deploy/quizmaster.prod.yml`**.
   *(La stack est images-only — pas besoin de la méthode Repository.)*
   > ⚠️ Ne pas utiliser `docker-compose.yml` (racine) : c'est le compose de **dev**,
   > il publie le port 5432 → erreur *« port 5432 is already allocated »*.
3. **Environment variables** :
   | Variable | Valeur |
   |----------|--------|
   | `POSTGRES_PASSWORD` | un mot de passe fort (alphanumérique) |
   | `POSTGRES_USER` | *(optionnel, défaut `quiz`)* |
   | `POSTGRES_DB` | *(optionnel, défaut `quizmaster`)* |

   > Les sous-domaines des fronts sont pré-réglés dans le compose
   > (`BOARD_HOST` / `MASTER_HOST` / `PLAYER_HOST`). Les modifier là si tu utilises
   > d'autres noms.
4. **Deploy the stack**.

Au démarrage, le backend applique les migrations Prisma puis écoute sur `:4002`.

### Vérification locale (sur le serveur)
```sh
curl http://localhost:4002/health          # {"status":"ok",...}
curl http://localhost:4002/api/categories  # [] tant que le seed n'est pas fait
```

---

## Étape 3 — Router les sous-domaines via le tunnel

Dans ton tunnel Cloudflare, ajouter **4 public hostnames**, tous vers la **même
URL** `<serveur>:4002` (selon le mode de ton cloudflared : `localhost:4002`,
`host.docker.internal:4002`, ou `IP_SERVEUR:4002`) :

| Public hostname | Type | URL (service) |
|-----------------|------|---------------|
| `quizmaster.geekinfo.org` | HTTP | `<serveur>:4002` |
| `quizmaster-board.geekinfo.org` | HTTP | `<serveur>:4002` |
| `quizmaster-master.geekinfo.org` | HTTP | `<serveur>:4002` |
| `quizmaster-player.geekinfo.org` | HTTP | `<serveur>:4002` |

*(WebSocket actif par défaut.)* Cloudflare crée les DNS automatiquement.

### Vérification publique
- `https://quizmaster.geekinfo.org/health` → `{"status":"ok",...}`
- `https://quizmaster-board…` / `-master…` / `-player…` → les fronts s'affichent

---

## Étape 4 — Charger les questions d'exemple (seed)

Une seule fois. Portainer → **Containers → `quizmaster-backend` → Console →
Connect (`/bin/sh`)** :

```sh
npm run seed
```

*(Équivalent : `docker exec -it quizmaster-backend npm run seed`.)*

---

## Étape 5 — Apps natives (optionnel)

Les fronts web sont servis par le serveur. Pour des **APK natifs**, `DEFAULT_URL`
dans `apps/player/App.tsx` et `apps/master/App.tsx` vaut déjà
`https://quizmaster.geekinfo.org` ; régénérer les APK (`scripts/eas-build.*` ou
build local du README).

---

## Mises à jour

Nouvelle version → relancer le workflow **Build Backend** (`push_image`), puis
Portainer : **Stacks → quizmaster → Update the stack** en cochant **Re-pull image**.
Les migrations s'appliquent au redémarrage. Les données sont préservées dans le
volume `quizmaster-db`.

---

## Dépannage

| Symptôme | Cause probable / solution |
|----------|---------------------------|
| **Error 1033 / 502** | cloudflared ne joint pas le backend : vérifier l'URL des public hostnames (`localhost:4002` / `host.docker.internal:4002` / `IP_SERVEUR:4002`) et que `curl http://localhost:4002/health` répond. |
| **Un sous-domaine de front renvoie l'API (ou 404)** | Le `Host` ne correspond pas : vérifier que `BOARD_HOST`/`MASTER_HOST`/`PLAYER_HOST` = exactement les hostnames publics, et que cloudflared ne réécrit pas le Host. |
| **`port is already allocated` (4002)** | Autre service sur 4002 : changer le mapping, ex. `ports: ["4012:4002"]`, et pointer le tunnel sur `:4012`. |
| **Le temps réel ne marche pas** | WebSocket : public hostname en `HTTP` (pas TCP). Cloudflare gère le WSS. |
| **`manifest unknown` / pull refusé** | GHCR privé : rendre le package public, **ou** registre `ghcr.io` + PAT (`read:packages`) dans Portainer, **ou** `docker login ghcr.io`. |
| **`relation ... does not exist`** | Migrations non appliquées : la commande backend contient bien `prisma migrate deploy`. |

---

## Fichiers liés
- `deploy/quizmaster.prod.yml` — la stack (db + backend)
- `deploy/backend-fronts.Dockerfile` — image prod : backend + 3 fronts statiques
- `deploy/.env.example` — variables d'environnement
- `.github/workflows/build-backend.yml` — construit/pousse l'image
- `backend/Dockerfile` — image backend seule (dev)
