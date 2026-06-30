# Boti frontend — Vite build served by nginx. Built from the monorepo root
# context so workspace install resolves.
FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY . .
RUN npm install

# Same-origin API: the app calls /api, nginx proxies it to the backend.
ENV VITE_API_BASE_URL=/api
RUN npm run build --workspace=frontend

# --- serve ---
FROM nginx:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
