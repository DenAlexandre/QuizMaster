#!/usr/bin/env bash
#
# QuizMaster — build des binaires natifs (Android/iOS) via EAS (cloud Expo).
#
# Prérequis :
#   - Un compte Expo (https://expo.dev). Authentification :
#       * CI / non-interactif : export EXPO_TOKEN=... (jeton de https://expo.dev/settings/access-tokens)
#       * Local : `npx eas-cli login` une fois
#   - Un build iOS nécessite un compte Apple Developer (géré par EAS à la 1re exécution).
#
# Usage :
#   scripts/eas-build.sh                              # both apps, android, profil preview (APK)
#   scripts/eas-build.sh player android preview
#   scripts/eas-build.sh master all production        # android + ios, AAB/IPA stores
#   scripts/eas-build.sh both android preview --local # build local (nécessite les toolchains)
#
# Arguments (positionnels, optionnels) :
#   1) app      : player | master | both      (défaut: both)
#   2) platform : android | ios | all          (défaut: android)
#   3) profile  : development | preview | production  (défaut: preview)
#   4) --local  : build sur cette machine au lieu du cloud
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

APP="${1:-both}"
PLATFORM="${2:-android}"
PROFILE="${3:-preview}"
LOCAL=""
for arg in "$@"; do [ "$arg" = "--local" ] && LOCAL="--local"; done

case "$APP" in player|master|both) ;; *) echo "app invalide: $APP (player|master|both)"; exit 1 ;; esac
case "$PLATFORM" in android|ios|all) ;; *) echo "platform invalide: $PLATFORM (android|ios|all)"; exit 1 ;; esac

# Non-interactif seulement si un jeton est fourni.
NONINT=""
if [ -n "${EXPO_TOKEN:-}" ]; then
  NONINT="--non-interactive"
  echo "🔑 EXPO_TOKEN détecté → build non-interactif"
else
  echo "ℹ️  EXPO_TOKEN absent → EAS demandera une connexion interactive si besoin"
fi

build_one() {
  local app="$1"
  echo "▶ EAS build : app=$app platform=$PLATFORM profile=$PROFILE ${LOCAL:+(local)}"
  cd "$ROOT/apps/$app"
  npx eas-cli build \
    --platform "$PLATFORM" \
    --profile "$PROFILE" \
    $NONINT $LOCAL
  echo "✓ build lancé/terminé pour $app"
}

if [ "$APP" = "both" ]; then
  build_one player
  build_one master
else
  build_one "$APP"
fi

echo "✅ eas-build terminé. Suivi des builds cloud : https://expo.dev"
