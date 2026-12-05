# Front Écran (board) — fichiers statiques servis par un mini serveur Node.
# Contexte de build = RACINE du dépôt.
FROM node:22-alpine
WORKDIR /app
COPY deploy/static-server.js ./serve.js
COPY apps/board/index.html apps/board/style.css apps/board/app.js /srv/
ENV STATIC_DIR=/srv
ENV PORT=8092
EXPOSE 8092
CMD ["node", "serve.js"]
