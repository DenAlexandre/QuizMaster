# QuizMaster 🎯

Jeu de quiz multijoueur temps réel (type Kahoot / Buzz!) — culture, cinéma, dessins animés, sport, politique…

## Architecture

```
┌─────────────────┐   ┌─────────────────┐   ┌──────────────────┐
│  App MASTER     │   │  App JOUEUR     │   │  Board (web TV)  │
│  (Flutter)      │   │  (Flutter)      │   │  diffusion écran │
└────────┬────────┘   └────────┬────────┘   └────────┬─────────┘
         │   WebSocket (temps réel) + REST (admin)    │
         └──────────────────────┬─────────────────────┘
                        ┌────────▼────────┐
                        │  BACKEND NestJS │  Game Engine autoritatif
                        │  + Socket.IO    │  (scores & pouvoirs)
                        └────────┬────────┘
                        ┌────────▼────────┐
                        │   PostgreSQL    │
                        └─────────────────┘
```

## Composants

| Dossier          | Rôle                                               | Stack                 |
|------------------|----------------------------------------------------|-----------------------|
| `backend/`       | API REST + moteur temps réel + moteur de jeu       | NestJS, Socket.IO, Prisma |
| `apps/master/`   | App animateur (gestion joueurs, lancement, écran)  | React Native (Expo)   |
| `apps/player/`   | App joueur (répondre, pouvoirs, 6 gros boutons)    | React Native (Expo)   |
| `apps/board/`    | Écran diffusé sur TV/projecteur                    | Web vanilla           |
| `packages/shared`| Contrats WebSocket / DTO partagés                  | TypeScript            |

## Démarrage rapide (backend + BDD)

```bash
# 1. Lancer PostgreSQL
docker compose up -d db

# 2. Backend
cd backend
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run seed        # insère les questions d'exemple par catégorie
npm run start:dev   # API sur http://localhost:3000
```

## Lancer les apps (Master & Joueur)

Les apps sont en **React Native + Expo**. Sur ton téléphone, installe **Expo Go**
(App Store / Play Store), puis :

```bash
cd apps/player   # ou apps/master
npm install
npm run start     # affiche un QR code → scanne-le avec Expo Go
# ou, pour tester dans le navigateur :
npm run web
```

> ℹ️ Depuis un téléphone, remplace `localhost` par l'IP locale de ta machine
> (ex. `http://192.168.1.20:3000`) dans le champ « Serveur » de l'app.

## Déroulé d'une partie

1. Lance le backend (voir plus haut).
2. **Master** : crée une partie → récupère le **PIN**, choisis les catégories.
3. **Board** : ouvre `apps/board/index.html`, saisis le PIN → écran de diffusion.
4. **Joueurs** : ouvrent l'app Joueur, saisissent le PIN + un pseudo.
5. Master lance la partie ; avant chaque question, les joueurs choisissent un pouvoir.
6. Master révèle, affiche les scores, puis le podium.

## État d'avancement

- [x] Architecture validée
- [x] Backend : modèle de données + API + WebSocket + seed (testé bout-en-bout)
- [x] Board web (diffusion écran) — `apps/board/index.html`
- [x] App Joueur (React Native / Expo) — `apps/player`
- [x] App Master (React Native / Expo) — `apps/master`
