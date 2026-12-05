# Déploiement — `quizmaster.geekinfo.org`

Déploiement du backend QuizMaster sur un serveur Linux, en **Docker**, géré via
**Portainer**. La stack contient **uniquement `db` + `backend`** : le tunnel
Cloudflare (`cloudflared`) est un **service géré à part** sur le serveur. Il route
`https://quizmaster.geekinfo.org` vers le backend, publié sur le **port 4002** de
l'hôte.

## Vue d'ensemble

```
                 Internet (HTTPS/WSS)
                        │
             ┌──────────▼───────────┐
             │   Cloudflare Edge     │  TLS + DNS (quizmaster.geekinfo.org)
             └──────────┬───────────┘
                        │  tunnel chiffré (sortant)
   ┌────────────────────▼───────────────────────────────┐  Serveur Linux + Docker
   │  ┌───────────────┐                                  │
   │  │  cloudflared  │  (service géré À PART)            │
   │  └───────┬───────┘                                  │
   │          │  http://<serveur>:4002                   │
   │  ┌───────▼────────────┐        ┌──────┐             │
   │  │ quizmaster-backend │───────▶│  db  │             │
   │  │  (publié :4002)    │        │  pg  │             │
   │  └────────────────────┘        └──────┘             │
   │        stack "quizmaster" (db + backend)            │
   └──────────────────────────────────────────────────────┘
```

- **cloudflared** (déjà déployé, hors de cette stack) → route
  `quizmaster.geekinfo.org` vers `http://<serveur>:4002`.
- **backend** (NestJS) écoute sur **4002**, publié sur l'hôte. Sert l'**API REST**,
  le **Socket.IO** (temps réel) et le client `socket.io.js`.
- **db** PostgreSQL, joint en interne par le backend (`db:5432`), données dans un
  volume Docker. **Aucun port db publié.**
- **TLS** assuré par Cloudflare au bord → le backend reste en HTTP en interne.
- **WebSocket** supporté nativement par Cloudflare Tunnel (rien à configurer).

## Prérequis

- Un serveur Linux avec **Docker** + **Portainer**.
- Le domaine **`geekinfo.org`** géré dans un compte **Cloudflare** (DNS actif).
- Un **tunnel Cloudflare + service cloudflared déjà en place** sur le serveur
  (géré indépendamment de cette stack).
- L'image backend sur un registre — par défaut
  `ghcr.io/denalexandre/quizmaster-backend:latest`, produite par le workflow
  GitHub **« Build Backend »** (`push_image = true`). Voir *Alternative sans
  registre* plus bas.

---

## Étape 1 — Image du backend

Depuis GitHub : onglet **Actions → Build Backend → Run workflow**, cocher
**`push_image`**. L'image est publiée sur
`ghcr.io/denalexandre/quizmaster-backend:latest`.

> **Visibilité GHCR** : par défaut le *package* est privé. Le plus simple est de
> le passer en **Public** (GitHub → Packages → quizmaster-backend → Package
> settings → Change visibility). Sinon, voir *Dépannage → GHCR privé*.

**Alternative sans registre** : dans `deploy/quizmaster.prod.yml`, remplacer la
ligne `image: ghcr.io/...` par `build: ../backend` et déployer la stack via la
méthode **Repository** de Portainer (le serveur construit l'image depuis le dépôt).

---

## Étape 2 — Déployer la stack dans Portainer

1. **Stacks → Add stack**, nom : `quizmaster`.
2. Choisir la source du compose :
   - **Web editor** : coller le contenu de **`deploy/quizmaster.prod.yml`**
     (db + backend uniquement).
   - **Repository** (dépôt Git) : régler impérativement le champ
     **« Compose path »** sur **`deploy/quizmaster.prod.yml`**.
     > ⚠️ Ne pas laisser `docker-compose.yml` (racine) : c'est le compose de
     > **dev**, il publie le port 5432 et provoque l'erreur
     > *« port 5432 is already allocated »* sur le serveur.
3. **Environment variables** → ajouter :
   | Variable | Valeur |
   |----------|--------|
   | `POSTGRES_PASSWORD` | un mot de passe fort (alphanumérique) |
   | `POSTGRES_USER` | *(optionnel, défaut `quiz`)* |
   | `POSTGRES_DB` | *(optionnel, défaut `quizmaster`)* |
4. **Deploy the stack**.

Au démarrage, le backend applique automatiquement les migrations Prisma
(`prisma migrate deploy`) puis écoute sur `:4002`.

### Vérification locale (sur le serveur)
```sh
curl http://localhost:4002/health          # {"status":"ok",...}
curl http://localhost:4002/api/categories  # [] tant que le seed n'est pas fait
```

---

## Étape 3 — Router le tunnel existant vers le backend

Dans ton tunnel Cloudflare déjà en place :
**Zero Trust → Networks → Tunnels → (ton tunnel) → Public Hostnames → Add a
public hostname** :
- **Subdomain** : `quizmaster`
- **Domain** : `geekinfo.org`
- **Type** : `HTTP`
- **URL** : `<serveur>:4002` — l'adresse à laquelle le backend est publié, selon
  comment tourne ton cloudflared :
  - cloudflared en **réseau host** → `localhost:4002`
  - cloudflared en **conteneur bridge** → `host.docker.internal:4002`
    *(ajouter `extra_hosts: ["host.docker.internal:host-gateway"]` au service
    cloudflared si besoin)*, ou directement l'**IP du serveur** `IP_SERVEUR:4002`
- *(Additional application settings → le WebSocket est actif par défaut.)*

**Save** → Cloudflare crée l'enregistrement DNS `quizmaster.geekinfo.org`.

### Vérification publique
- `https://quizmaster.geekinfo.org/health` → `{"status":"ok",...}`

---

## Étape 4 — Charger les questions d'exemple (seed)

Une seule fois, après le premier déploiement. Dans Portainer :
**Containers → `quizmaster-backend` → Console → Connect (`/bin/sh`)**, puis :

```sh
npm run seed
```

*(Équivalent CLI : `docker exec -it quizmaster-backend npm run seed`.)*

---

## Étape 5 — Pointer les apps vers le domaine

Les apps mobiles embarquent l'URL du serveur. Pour la prod, remplacer dans
`apps/player/App.tsx` **et** `apps/master/App.tsx` :

```ts
const DEFAULT_URL = 'https://quizmaster.geekinfo.org';
```

Puis régénérer les APK (voir `scripts/eas-build.*` ou le build local décrit dans
le README). Les joueurs n'ont alors plus rien à saisir comme serveur.

**Écran (board)** : l'écran de diffusion (`apps/board`) se connecte au serveur
saisi à l'ouverture. Pour l'utiliser avec la prod :
- soit l'ouvrir en local et saisir `https://quizmaster.geekinfo.org` ;
- soit l'héberger (Cloudflare Pages, Netlify…) en remplaçant dans
  `apps/board/index.html` la source du script par
  `https://quizmaster.geekinfo.org/socket.io/socket.io.js`.

---

## Mises à jour

Nouvelle version du backend → relancer le workflow **Build Backend**
(`push_image`), puis dans Portainer : **Stacks → quizmaster → Update the stack**
en cochant **Re-pull image**. Les migrations s'appliquent au redémarrage.

Les données (PostgreSQL) sont préservées dans le volume `quizmaster-db`.

---

## Dépannage

| Symptôme | Cause probable / solution |
|----------|---------------------------|
| **Error 1033 / 502** sur le domaine | cloudflared ne joint pas le backend : vérifier l'URL du public hostname (`localhost:4002` / `host.docker.internal:4002` / `IP_SERVEUR:4002` selon le mode) et que `curl http://localhost:4002/health` répond sur le serveur. |
| **`port is already allocated` (4002)** | Un autre service utilise déjà 4002 : changer le mapping hôte, ex. `ports: ["4012:4002"]`, et pointer le tunnel sur `:4012`. |
| **Le temps réel ne marche pas** (lobby vide) | WebSocket : public hostname en `HTTP` (pas TCP). Cloudflare gère le WSS automatiquement. |
| **`manifest unknown` / pull refusé** | GHCR privé : rendre le package public, **ou** ajouter dans Portainer **Registries** un registre `ghcr.io` avec un **PAT** (scope `read:packages`), **ou** `docker login ghcr.io` sur l'hôte. |
| **`relation ... does not exist`** | Migrations non appliquées : vérifier que la commande backend contient `prisma migrate deploy` (déjà le cas dans la stack). |

---

## Fichiers liés
- `deploy/quizmaster.prod.yml` — la stack (db + backend ; pas de cloudflared)
- `deploy/.env.example` — variables d'environnement
- `.github/workflows/build-backend.yml` — construit/pousse l'image backend
- `backend/Dockerfile` — image du backend
