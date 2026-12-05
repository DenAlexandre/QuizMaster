# Front Animateur (master) — export web Expo servi par un mini serveur Node.
# Contexte de build = RACINE du dépôt. Proxy SSL : --build-arg INSECURE_TLS=0.
FROM node:22 AS build
WORKDIR /app
ARG INSECURE_TLS=""
ENV NODE_TLS_REJECT_UNAUTHORIZED=$INSECURE_TLS
COPY apps/master/package*.json ./
RUN npm install
COPY apps/master/ ./
RUN npx expo export --platform web   # → /app/dist

FROM node:22-alpine
WORKDIR /app
COPY deploy/static-server.js ./serve.js
COPY --from=build /app/dist /srv
ENV STATIC_DIR=/srv
ENV PORT=8091
EXPOSE 8091
CMD ["node", "serve.js"]
