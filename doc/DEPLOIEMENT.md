# Déploiement — `quizmaster.geekinfo.org`

Déploiement du backend QuizMaster sur un serveur Linux, en **Docker**, géré via
**Portainer**, et exposé sur `https://quizmaster.geekinfo.org` grâce à un
**tunnel Cloudflare (cloudflared)**. **Pas de reverse proxy, pas de port ouvert**
sur le serveur : cloudflared établit une connexion *sortante* vers Cloudflare et
route le trafic directement vers le conteneur `backend`.

## Vue d'ensemble

```
                 Internet (HTTPS/WSS)
                        │
             ┌──────────▼───────────┐
             │   Cloudflare Edge     │  TLS + DNS (quizmaster.geekinfo.org)
             └──────────┬───────────┘
                        │  tunnel chiffré (sortant)
          ┌─────────────▼──────────────────────────┐  Serveur Linux + Docker
          │  ┌───────────┐   ┌─────────┐   ┌──────┐ │
          │  │cloudflared │──▶│ backend │──▶│  db  │ │   réseau Docker interne
          │  └───────────┘   │  :8088  │   │ pg   │ │
          │   (tunnel run)   └─────────┘   └──────┘ │
          └──────────────────────────────────────────┘
```

- **cloudflared** → route `quizmaster.geekinfo.org` vers `http://backend:8088`
  (résolu par le DNS interne de Docker ; les deux conteneurs partagent le réseau).
- **backend** (NestJS) sert l'**API REST**, le **Socket.IO** (temps réel) et le
  client `socket.io.js`. Aucun port publié (`expose` interne uniquement).
- **db** PostgreSQL, données persistées dans un volume Docker.
- **TLS** assuré par Cloudflare au bord → le backend reste en HTTP en interne.
- **WebSocket** supporté nativement par Cloudflare Tunnel (rien à configurer).

## Prérequis

- Un serveur Linux avec **Docker** + **Portainer** installés.
- Le domaine **`geekinfo.org`** géré dans un compte **Cloudflare** (DNS actif).
- L'image backend disponible sur un registre — par défaut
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

## Étape 2 — Créer le tunnel Cloudflare

1. Aller sur **Cloudflare → Zero Trust → Networks → Tunnels → Create a tunnel**.
2. Type **Cloudflared**, nommer le tunnel (ex. `quizmaster`), **Save**.
3. Choisir le connecteur **Docker** : Cloudflare affiche une commande contenant
   le **jeton** (`--token eyJ...`). **Copier uniquement ce jeton** — on le mettra
   dans la variable `TUNNEL_TOKEN` (on ne lance pas la commande à la main,
   c'est le conteneur `cloudflared` de la stack qui s'en charge).
4. Onglet **Public Hostnames → Add a public hostname** :
   - **Subdomain** : `quizmaster`
   - **Domain** : `geekinfo.org`
   - **Type** : `HTTP`
   - **URL** : `backend:8088`
   - *(Additional application settings → le WebSocket est actif par défaut.)*
5. **Save**. Cloudflare crée automatiquement l'enregistrement DNS
   `quizmaster.geekinfo.org`.

---

## Étape 3 — Déployer la stack dans Portainer

1. **Stacks → Add stack**, nom : `quizmaster`.
2. **Web editor** : coller le contenu de **`deploy/docker-compose.yml`**.
3. **Environment variables** → ajouter :
   | Variable | Valeur |
   |----------|--------|
   | `POSTGRES_PASSWORD` | un mot de passe fort |
   | `TUNNEL_TOKEN` | le jeton copié à l'étape 2 |
   | `POSTGRES_USER` | *(optionnel, défaut `quiz`)* |
   | `POSTGRES_DB` | *(optionnel, défaut `quizmaster`)* |
4. **Deploy the stack**.

Au démarrage, le backend applique automatiquement les migrations Prisma
(`prisma migrate deploy`) puis lance l'API. Le conteneur `cloudflared` doit
passer à l'état **HEALTHY/connected** (visible aussi dans le dashboard Cloudflare,
onglet du tunnel).

### Vérification
- `https://quizmaster.geekinfo.org/health` → `{"status":"ok",...}`
- `https://quizmaster.geekinfo.org/api/categories` → liste des catégories
  *(vide tant que le seed n'est pas fait — étape 4)*

---

## Étape 4 — Charger les questions d'exemple (seed)

Une seule fois, après le premier déploiement. Dans Portainer :
**Containers → `quizmaster-backend` (ou le nom généré) → Console → Connect
(`/bin/sh`)**, puis :

```sh
npm run seed
```

*(En ligne de commande équivalent : `docker exec -it <backend> npm run seed`.)*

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
| **Error 1033 / 530** Cloudflare | Le tunnel n'est pas connecté : vérifier les logs du conteneur `cloudflared` et que `TUNNEL_TOKEN` est correct. |
| **502 / Bad Gateway** | Le backend n'est pas prêt ou l'URL du public hostname n'est pas `backend:8088`. Vérifier `GET /health` et les logs backend. |
| **Le temps réel ne marche pas** (lobby vide, pas de question) | WebSocket : confirmer que le public hostname est en `HTTP` (pas TCP) et que `backend:8088` répond. Cloudflare gère le WSS automatiquement. |
| **`manifest unknown` / pull refusé** | GHCR privé : rendre le package public, **ou** ajouter dans Portainer **Registries** un registre `ghcr.io` avec un **PAT** (scope `read:packages`), **ou** `docker login ghcr.io` sur l'hôte. |
| **`relation ... does not exist`** | Migrations non appliquées : vérifier que la commande backend contient `prisma migrate deploy` (déjà le cas dans la stack). |
| **`cloudflared` redémarre en boucle** | Jeton invalide/expiré : recréer le connecteur Docker dans le dashboard et mettre à jour `TUNNEL_TOKEN`. |

---

## Fichiers liés
- `deploy/docker-compose.yml` — la stack (db + backend + cloudflared)
- `.github/workflows/build-backend.yml` — construit/pousse l'image backend
- `backend/Dockerfile` — image du backend
