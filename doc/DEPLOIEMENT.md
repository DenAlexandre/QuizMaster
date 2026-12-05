# Déploiement — `quizmaster.geekinfo.org`

Déploiement de QuizMaster sur un serveur Linux, en **Docker**, géré via
**Portainer**. **Un conteneur par composant** : `db`, `backend` (API), et **3
conteneurs front** (player, master, board). Chaque front est servi par un **mini
serveur Node statique** (`deploy/static-server.js`) — **pas de nginx**. Le tunnel
Cloudflare (`cloudflared`), géré à part, route chaque sous-domaine vers le port
du conteneur correspondant.

| Sous-domaine | Port hôte | Conteneur |
|--------------|-----------|-----------|
| `quizmaster.geekinfo.org` | `4002` | `quizmaster-backend` (API + Socket.IO) |
| `quizmaster-player.geekinfo.org` | `8090` | `quizmaster-player` |
| `quizmaster-master.geekinfo.org` | `8091` | `quizmaster-master` |
| `quizmaster-board.geekinfo.org` | `8092` | `quizmaster-board` |

## Vue d'ensemble

```
                 Internet (HTTPS/WSS)
                        │
             ┌──────────▼───────────┐
             │   Cloudflare Edge     │  TLS + DNS (*.geekinfo.org)
             └──────────┬───────────┘
                        │  tunnel chiffré (sortant)
   ┌────────────────────▼───────────────────────────────┐  Serveur Linux + Docker
   │  ┌───────────────┐  chaque sous-domaine → un conteneur│
   │  │  cloudflared  │──┬─────┬─────┬─────┐              │
   │  └───────────────┘  │:4002│:8090│:8091│:8092         │
   │   ┌──────┐  ┌───────▼──┐ ┌▼─────┐ ┌▼─────┐ ┌▼─────┐  │
   │   │  db  │◀─│ backend  │ │player│ │master│ │board │  │
   │   │  pg  │  │  (API)   │ │ web  │ │ web  │ │      │  │
   │   └──────┘  └──────────┘ └──────┘ └──────┘ └──────┘  │
   │          stack "quizmaster" (db + backend + 3 fronts)│
   └──────────────────────────────────────────────────────┘
```

- **cloudflared** (hors stack) → route chaque sous-domaine vers le port du bon
  conteneur (`4002` API, `8090` player, `8091` master, `8092` board).
- **backend** (NestJS) : API + Socket.IO sur `4002` (image GHCR).
- **player / master / board** : conteneurs statiques (Node, mini serveur), fronts
  construits depuis `apps/*`. Ils appellent l'API via `quizmaster.geekinfo.org`.
- **db** PostgreSQL, joint en interne (`db:5432`), volume Docker. **Non publié.**
- **TLS** par Cloudflare ; **WebSocket** supporté nativement.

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
L'image backend est poussée sur `ghcr.io/denalexandre/quizmaster-backend:latest`.
(Les 3 fronts, eux, sont construits depuis les sources par la stack — voir étape 2.)

> **Visibilité GHCR** : par défaut le *package* est privé. Le plus simple est de
> le passer en **Public**. Sinon voir *Dépannage → GHCR privé*.

**Alternative sans registre** : remplacer dans le compose la ligne backend
`image: ghcr.io/...` par `build: ../backend`.

---

## Étape 2 — Déployer la stack dans Portainer

1. **Stacks → Add stack**, nom : `quizmaster`.
2. Méthode **Repository** (obligatoire — les 3 fronts se construisent depuis les
   sources) :
   - **Repository URL** : l'URL du dépôt Git
   - **Compose path** : **`deploy/quizmaster.prod.yml`**
   > ⚠️ Ne pas utiliser `docker-compose.yml` (racine) : c'est le compose de **dev**,
   > il publie le port 5432 → erreur *« port 5432 is already allocated »*.
3. **Environment variables** :
   | Variable | Valeur |
   |----------|--------|
   | `POSTGRES_PASSWORD` | un mot de passe fort (alphanumérique) |
   | `POSTGRES_USER` | *(optionnel, défaut `quiz`)* |
   | `POSTGRES_DB` | *(optionnel, défaut `quizmaster`)* |

   > Les ports des fronts (8090/8091/8092) sont fixés dans le compose et les
   > Dockerfiles front — les modifier là si besoin.
4. **Deploy the stack**.

Au démarrage : le backend applique les migrations Prisma et écoute l'API sur
`:4002` ; chaque conteneur front sert son export sur son port.

### Vérification locale (sur le serveur)
```sh
curl http://localhost:4002/health          # {"status":"ok",...}
curl -s http://localhost:8090/ | grep title # <title>QuizMaster Joueur</title>
```

---

## Étape 3 — Router les sous-domaines via le tunnel

Dans ton tunnel Cloudflare, ajouter **4 public hostnames**, chacun vers **son
port** (remplacer `<serveur>` selon le mode de ton cloudflared : `localhost`,
`host.docker.internal`, ou l'IP du serveur) :

| Public hostname | Type | URL (service) |
|-----------------|------|---------------|
| `quizmaster.geekinfo.org` | HTTP | `<serveur>:4002` |
| `quizmaster-player.geekinfo.org` | HTTP | `<serveur>:8090` |
| `quizmaster-master.geekinfo.org` | HTTP | `<serveur>:8091` |
| `quizmaster-board.geekinfo.org` | HTTP | `<serveur>:8092` |

*(WebSocket actif par défaut.)* Cloudflare crée les DNS automatiquement.

### Vérification publique
- `https://quizmaster.geekinfo.org/health` → `{"status":"ok",...}`
- `https://quizmaster-player…` / `-master…` / `-board…` → les fronts s'affichent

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
| **Un conteneur front ne répond pas** | Vérifier que le conteneur (`quizmaster-player`/`-master`/`-board`) tourne et que son port est publié. Ses logs affichent `Static server sur :PORT (/srv)`. |
| **Un front ne se construit pas / la stack ne build pas** | Utiliser la méthode **Repository** (les fronts ont un `build:`). Si proxy SSL au build, passer `INSECURE_TLS=0` en build-arg. |
| **`port is already allocated` (4002/8090/8091/8092)** | Port déjà pris : changer le mapping hôte, ex. `ports: ["9090:8090"]`, et pointer le tunnel sur `:9090`. |
| **Le temps réel ne marche pas** | WebSocket : public hostname en `HTTP` (pas TCP). Cloudflare gère le WSS. |
| **`manifest unknown` / pull refusé** | GHCR privé : rendre le package public, **ou** registre `ghcr.io` + PAT (`read:packages`) dans Portainer, **ou** `docker login ghcr.io`. |
| **`relation ... does not exist`** | Migrations non appliquées : la commande backend contient bien `prisma migrate deploy`. |

---

## Fichiers liés
- `deploy/quizmaster.prod.yml` — la stack (db + backend + 3 fronts)
- `deploy/static-server.js` — mini serveur statique Node (partagé par les fronts)
- `deploy/board.Dockerfile`, `deploy/master-web.Dockerfile`, `deploy/player-web.Dockerfile` — images front
- `deploy/.env.example` — variables d'environnement
- `.github/workflows/build-backend.yml` — construit/pousse l'image backend
- `backend/Dockerfile` — image backend
