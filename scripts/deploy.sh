#!/usr/bin/env bash
#
# QuizMaster — déploiement de la stack (PostgreSQL + backend) via Docker Compose.
# Les migrations Prisma sont appliquées automatiquement au démarrage du backend
# (voir la commande du service `backend` dans docker-compose.yml).
#
# Usage :
#   scripts/deploy.sh                # build + up + attente santé
#   scripts/deploy.sh --seed         # idem puis insère les questions d'exemple
#   scripts/deploy.sh down           # arrête la stack
#   scripts/deploy.sh logs           # suit les logs du backend
#   scripts/deploy.sh seed           # (re)lance uniquement le seed
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# Choisit `docker compose` (v2) ou `docker-compose` (v1).
if docker compose version >/dev/null 2>&1; then DC="docker compose"; else DC="docker-compose"; fi

ACTION="${1:-up}"
SEED=0
[ "${2:-}" = "--seed" ] && SEED=1
[ "${1:-}" = "--seed" ] && { ACTION="up"; SEED=1; }
[ "${QM_SEED:-0}" = "1" ] && SEED=1

wait_healthy() {
  echo "⏳ Attente du backend (http://localhost:3000/health)…"
  for i in $(seq 1 30); do
    if curl -fsS http://localhost:3000/health >/dev/null 2>&1; then
      echo "✓ Backend opérationnel"
      return 0
    fi
    sleep 2
  done
  echo "❌ Le backend n'a pas répondu à temps. Logs :"
  $DC logs --tail=40 backend
  exit 1
}

run_seed() {
  echo "🌱 Seed des données d'exemple…"
  $DC exec -T backend npm run seed
}

case "$ACTION" in
  up)
    echo "🐳 Build + démarrage de la stack…"
    $DC up -d --build
    wait_healthy
    [ "$SEED" = "1" ] && run_seed
    echo "✅ Déployé. API : http://localhost:3000  ·  BDD : localhost:5432"
    ;;
  down)
    echo "🛑 Arrêt de la stack…"
    $DC down
    ;;
  logs)
    $DC logs -f backend
    ;;
  seed)
    run_seed
    ;;
  *)
    echo "Action inconnue : $ACTION (attendu: up|down|logs|seed [--seed])"
    exit 1
    ;;
esac
