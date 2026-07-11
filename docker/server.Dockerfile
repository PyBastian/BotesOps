FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @game/server... build
EXPOSE 2567
CMD ["pnpm","--filter","@game/server","start"]
