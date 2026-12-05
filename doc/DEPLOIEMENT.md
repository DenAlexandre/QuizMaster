# Déploiement — `quizmaster.geekinfo.org`

Déploiement du backend QuizMaster sur un serveur Linux, en **Docker**, géré via
**Portainer**, et exposé sur `https://quizmaster.geekinfo.org` grâce au
**service cloudflared DÉJÀ présent sur le serveur** (tunnel Cloudflare partagé).
**Pas de reverse proxy, pas de port ouvert** : le backend est simplement rattaché
au réseau Docker du tunnel, qui route le trafic vers lui.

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
   │  │  cloudflared  │  (service existant, autre stack) │
   │  └───────┬───────┘                                  │
   │          │  réseau Docker partagé : "cloudflared"   │
   │  ┌───────▼────────────┐        ┌──────┐             │
   │  │ quizmaster-backend │───────▶│  db  │  (réseau    │
   │  │       :4002        │        │  pg  │   "internal")│
   │  └────────────────────┘        └──────┘             │
   │        stack "quizmaster" (db + backend)            │
   └──────────────────────────────────────────────────────┘
```

- **cloudflared** (déjà déployé) → route `quizmaster.geekinfo.org` vers
  `http://quizmaster-backend:4002`, résolu via le **réseau Docker partagé**.
- **backend** (NestJS) sert l'**API REST**, le **Socket.IO** (temps réel) et le
  client `socket.io.js`. Aucun port publié sur l'hôte.
- **db** PostgreSQL (réseau privé `internal`), données dans un volume Docker.
- **TLS** assuré par Cloudflare au bord → le backend reste en HTTP en interne.
- **WebSocket** supporté nativement par Cloudflare Tunnel (rien à configurer).

## Prérequis

- Un serveur Linux avec **Docker** + **Portainer**.
- Le domaine **`geekinfo.org`** géré dans un compte **Cloudflare** (DNS actif).
- Un **tunnel Cloudflare + service cloudflared déjà en place** sur le serveur, et
  le **nom de son réseau Docker** (voir étape 2). C'est à ce réseau que le backend
  sera rattaché.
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

**Alternative sans registre** : dans `deploy/docker-compose.yml`, remplacer la
ligne `image: ghcr.io/...` par `build: ../backend` et déployer la stack via la
méthode **Repository** de Portainer (le serveur construit l'image depuis le dépôt).

---

## Étape 2 — Rattacher au tunnel existant

Le service cloudflared est déjà là : on **ajoute juste une route** et on partage
son réseau Docker.

### 2.1 — Identifier le réseau Docker du tunnel
Sur le serveur (ou via Portainer → Networks) :

```sh
docker network ls
# Nom du/des réseau(x) du conteneur cloudflared :
docker inspect <conteneur_cloudflared> -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}'
```

Noter ce nom. Si ce n'est pas `cloudflared`, l'adapter dans
`deploy/docker-compose.yml` (section `networks`, clé externe) :

```yaml
networks:
  cloudflared:
    external: true
    name: <nom_reel_du_reseau>   # <- adapter ici
```

### 2.2 — Ajouter la route publique
Cloudflare → **Zero Trust → Networks → Tunnels → (ton tunnel) → Public Hostnames
→ Add a public hostname** :
- **Subdomain** : `quizmaster`
- **Domain** : `geekinfo.org`
- **Type** : `HTTP`
- **URL** : `quizmaster-backend:4002`  ← nom du conteneur backend + port
- *(Additional application settings → le WebSocket est actif par défaut.)*

**Save** → Cloudflare crée l'enregistrement DNS `quizmaster.geekinfo.org`.

> Le conteneur cloudflared et `quizmaster-backend` doivent être sur le **même
> réseau Docker** pour que `quizmaster-backend` soit résolu (c'est le rôle de
> l'étape 2.1).

---

## Étape 3 — Déployer la stack dans Portainer

1. **Stacks → Add stack**, nom : `quizmaster`.
2. **Web editor** : coller le contenu de **`deploy/docker-compose.yml`**
   (db + backend uniquement — **pas** de cloudflared).
3. **Environment variables** → ajouter :
   | Variable | Valeur |
   |----------|--------|
   | `POSTGRES_PASSWORD` | un mot de passe fort (alphanumérique) |
   | `POSTGRES_USER` | *(optionnel, défaut `quiz`)* |
   | `POSTGRES_DB` | *(optionnel, défaut `quizmaster`)* |
4. **Deploy the stack**.

Au démarrage, le backend applique automatiquement les migrations Prisma
(`prisma migrate deploy`) puis écoute sur `:4002`.

### Vérification
- `https://quizmaster.geekinfo.org/health` → `{"status":"ok",...}`
- `https://quizmaster.geekinfo.org/api/categories` → liste des catégories
  *(vide tant que le seed n'est pas fait — étape 4)*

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
| **Error 1033 / 502** sur le domaine | cloudflared ne joint pas le backend : vérifier que `quizmaster-backend` et cloudflared sont sur le **même réseau** (étape 2.1) et que l'URL du public hostname est `quizmaster-backend:4002`. |
| **`network cloudflared declared as external, but could not be found`** | Le nom du réseau externe ne correspond pas : ajuster `networks.cloudflared.name` dans le compose (voir étape 2.1). |
| **Le temps réel ne marche pas** (lobby vide) | WebSocket : public hostname en `HTTP` (pas TCP), et `quizmaster-backend:4002` répond. Cloudflare gère le WSS automatiquement. |
| **`manifest unknown` / pull refusé** | GHCR privé : rendre le package public, **ou** ajouter dans Portainer **Registries** un registre `ghcr.io` avec un **PAT** (scope `read:packages`), **ou** `docker login ghcr.io` sur l'hôte. |
| **`relation ... does not exist`** | Migrations non appliquées : vérifier que la commande backend contient `prisma migrate deploy` (déjà le cas dans la stack). |
| **`port is already allocated`** | Tu déploies le mauvais compose (celui de dev publie 5432). Utiliser `deploy/docker-compose.yml` qui n'expose aucun port. |

---

## Fichiers liés
- `deploy/docker-compose.yml` — la stack (db + backend ; cloudflared est externe)
- `deploy/.env.example` — variables d'environnement
- `.github/workflows/build-backend.yml` — construit/pousse l'image backend
- `backend/Dockerfile` — image du backend
