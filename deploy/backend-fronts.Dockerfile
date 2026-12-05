# Image de PRODUCTION : backend NestJS + les 3 fronts servis en statique
# (par sous-domaine, via le backend — pas de nginx).
# Contexte de build = RACINE du dépôt :
#   docker build -f deploy/backend-fronts.Dockerfile -t quizmaster-backend .
# Réseau proxy SSL : ajouter --build-arg INSECURE_TLS=0.

# ── 1) Front master (Expo → web) ──
FROM node:22 AS master
WORKDIR /m
ARG INSECURE_TLS=""
ENV NODE_TLS_REJECT_UNAUTHORIZED=$INSECURE_TLS
COPY apps/master/package*.json ./
RUN npm install
COPY apps/master/ ./
RUN npx expo export --platform web   # → /m/dist

# ── 2) Front player (Expo → web) ──
FROM node:22 AS player
WORKDIR /p
ARG INSECURE_TLS=""
ENV NODE_TLS_REJECT_UNAUTHORIZED=$INSECURE_TLS
COPY apps/player/package*.json ./
RUN npm install
COPY apps/player/ ./
RUN npx expo export --platform web   # → /p/dist

# ── 3) Backend + assemblage des fronts dans public/ ──
FROM node:22
WORKDIR /app
ARG INSECURE_TLS=""
ENV NODE_TLS_REJECT_UNAUTHORIZED=$INSECURE_TLS
COPY backend/package*.json ./
RUN npm install
COPY backend/ ./
RUN npx prisma generate && npm run build

# Fronts statiques servis par le backend (public/<role>)
COPY apps/board/ ./public/board/
COPY --from=master /m/dist ./public/master/
COPY --from=player /p/dist ./public/player/

EXPOSE 4002 8090 8091 8092
CMD ["npm", "run", "start:prod"]
