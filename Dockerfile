# --- 1. Aşama: bağımlılıkları kur ve SvelteKit'i derle ---
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# --- 2. Aşama: sadece çalışmak için gereken dosyalarla küçük bir üretim imajı ---
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# adapter-node çıktısı (build/) SvelteKit rotalarını içerir; server.js ve src/lib/server ise
# server.js tarafından düz Node import'larıyla (Vite paketlemesi dışında) kullanılır, bu yüzden
# ikisi de imaja ayrıca kopyalanmalı.
COPY --from=build /app/build ./build
COPY --from=build /app/server.js ./server.js
COPY --from=build /app/src/lib/server ./src/lib/server

EXPOSE 3000
CMD ["node", "server.js"]
