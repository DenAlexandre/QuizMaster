#!/usr/bin/env bash
#
# QuizMaster — build de tous les composants (backend + apps web + board).
# Produit :
#   backend/dist                 (API NestJS compilée)
#   apps/player/dist             (bundle web Expo)
#   apps/master/dist             (bundle web Expo)
#   build/board                  (copie statique du board)
#
# Usage :
#   scripts/build.sh                  # build complet
#   scripts/build.sh backend          # un seul composant : backend|player|master|board
#   QM_INSECURE_TLS=1 scripts/build.sh  # contourne l'interception SSL (réseau d'entreprise)
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${1:-all}"

# Contournement SSL optionnel (proxy d'entreprise qui casse les téléchargements).
if [ "${QM_INSECURE_TLS:-0}" = "1" ]; then
  export NODE_TLS_REJECT_UNAUTHORIZED=0
  echo "⚠️  NODE_TLS_REJECT_UNAUTHORIZED=0 (vérification TLS désactivée)"
fi

# npm ci si lockfile présent, sinon npm install.
npm_install() {
  if [ -f package-lock.json ]; then npm ci; else npm install; fi
}

build_backend() {
  echo "▶ Build backend…"
  cd "$ROOT/backend"
  npm_install
  npx prisma generate
  npm run build
  echo "✓ backend/dist"
}

build_expo() {
  local app="$1"
  echo "▶ Build app $app (web)…"
  cd "$ROOT/apps/$app"
  npm_install
  npx expo export --platform web
  echo "✓ apps/$app/dist"
}

build_board() {
  echo "▶ Build board (statique)…"
  mkdir -p "$ROOT/build/board"
  cp "$ROOT/apps/board/"*.html "$ROOT/apps/board/"*.css "$ROOT/apps/board/"*.js "$ROOT/build/board/"
  echo "✓ build/board"
}

case "$TARGET" in
  all)     build_backend; build_expo player; build_expo master; build_board ;;
  backend) build_backend ;;
  player)  build_expo player ;;
  master)  build_expo master ;;
  board)   build_board ;;
  *) echo "Cible inconnue : $TARGET (attendu: all|backend|player|master|board)"; exit 1 ;;
esac

echo "✅ Build terminé ($TARGET)"
