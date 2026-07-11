FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app
ARG VITE_GAME_SERVER_URL=http://localhost:2567
ENV VITE_GAME_SERVER_URL=$VITE_GAME_SERVER_URL
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @game/client... build
FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/client/dist /usr/share/nginx/html
HEALTHCHECK CMD wget -q -O /dev/null http://localhost/ || exit 1
