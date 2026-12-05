# Base Debian (et non Alpine) : openssl/libssl déjà présents pour Prisma, et pas
# besoin d'apk/apt — impossible derrière le proxy SSL d'entreprise.
FROM node:22

WORKDIR /app

# Réseau d'entreprise : si INSECURE_TLS=0 est passé en build-arg, la vérification
# TLS est désactivée (proxy qui intercepte le SSL). Laissé vide = build sécurisé.
ARG INSECURE_TLS=""
ENV NODE_TLS_REJECT_UNAUTHORIZED=$INSECURE_TLS

COPY package*.json ./
RUN npm install

COPY . .

RUN npx prisma generate
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start:prod"]
