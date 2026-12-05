# Scripts

Scripts de build et de déploiement de QuizMaster. Chaque script existe en deux
versions : **`.ps1`** (Windows / PowerShell) et **`.sh`** (Linux / macOS / CI).

| Script         | Rôle                                                              |
|----------------|-------------------------------------------------------------------|
| `build.*`      | Compile le backend, exporte les apps en web, copie le board       |
| `deploy.*`     | Déploie la stack (Postgres + backend) via Docker Compose          |
| `eas-build.*`  | Build des binaires natifs Android/iOS des apps via EAS (cloud Expo) |

## Build

```bash
# Linux / macOS
scripts/build.sh                 # tout
scripts/build.sh backend         # un seul composant : backend|player|master|board
QM_INSECURE_TLS=1 scripts/build.sh   # réseau d'entreprise (interception SSL)
```
```powershell
# Windows
scripts\build.ps1                # tout
scripts\build.ps1 backend        # un seul composant
scripts\build.ps1 -InsecureTls   # réseau d'entreprise (interception SSL)
```

Sorties : `backend/dist`, `apps/player/dist`, `apps/master/dist`, `build/board`.

## Build natif (Android / iOS) — EAS

Génère les binaires installables (APK/AAB Android, IPA iOS) via le cloud Expo.
Chaque app a son `eas.json` (profils `development` / `preview` / `production`).
Le profil **`preview`** produit un **APK** directement installable sur un téléphone.

**Prérequis** : un compte [expo.dev](https://expo.dev).
- CI / non-interactif : `export EXPO_TOKEN=...` (jeton depuis *Settings → Access Tokens*)
- Local : `npx eas-cli login` une seule fois
- iOS : nécessite un compte Apple Developer (EAS gère les certificats à la 1re exécution)

```bash
# Linux / macOS            app        platform        profile
scripts/eas-build.sh                                   # both, android, preview (APK)
scripts/eas-build.sh player android preview
scripts/eas-build.sh master all     production         # android + ios, pour les stores
scripts/eas-build.sh both   android preview --local    # build local (toolchains requis)
```
```powershell
# Windows
scripts\eas-build.ps1
scripts\eas-build.ps1 -App player -Platform android -Profile preview
scripts\eas-build.ps1 -App master -Platform all -Profile production
scripts\eas-build.ps1 -App both -Platform android -Local
```

Les builds cloud se suivent sur https://expo.dev. Les identifiants d'app sont
`com.denalexandre.quizmaster.player` et `com.denalexandre.quizmaster.master`
(voir `apps/*/app.json`).

## Deploy

Démarre PostgreSQL + le backend en conteneurs. Les migrations Prisma sont
appliquées automatiquement au démarrage du backend (`prisma migrate deploy`).

```bash
scripts/deploy.sh                # build + up + attente du healthcheck
scripts/deploy.sh --seed         # idem + questions d'exemple
scripts/deploy.sh down           # arrêt
scripts/deploy.sh logs           # logs du backend
```
```powershell
scripts\deploy.ps1               # build + up + attente du healthcheck
scripts\deploy.ps1 -Seed         # idem + questions d'exemple
scripts\deploy.ps1 down          # arrêt
```

### Note réseau d'entreprise
Le `Dockerfile` installe les dépendances et génère le client Prisma **à
l'intérieur du conteneur**. Derrière un proxy SSL d'entreprise, ces
téléchargements peuvent échouer faute du certificat racine de l'entreprise dans
l'image. Dans ce cas, fournir le CA à l'image ou builder hors du réseau filtré.
