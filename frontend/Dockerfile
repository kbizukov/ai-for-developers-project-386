# Контекст сборки — корень репозитория: npm workspaces используют общий package-lock.json.
FROM node:26.15.1-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
RUN npm ci --workspace frontend
COPY frontend frontend
RUN npm run build --workspace frontend

FROM nginxinc/nginx-unprivileged:1.31-alpine3.23
ENV BACKEND_URL=http://backend:3000
COPY frontend/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 8080
