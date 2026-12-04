FROM node:22-alpine
RUN corepack enable
WORKDIR /app
COPY . .
ARG VITE_AGRIGO_URL
RUN pnpm install --frozen-lockfile && pnpm build
RUN mkdir -p /data && chown node:node /data
ENV NODE_ENV=production DATA_DIR=/data
USER node
EXPOSE 8080
CMD ["node", "artifacts/api-server/dist/index.mjs"]
