# syntax=docker/dockerfile:1

# Vite reads VITE_* variables at BUILD time and embeds them in the bundle.
# Pass them as build args (docker compose: build.args) so the browser gets
# the public URLs of the api-gateway and of the card gateway SDK.

FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# Cypress is a devDependency used only by `npm run test:e2e` on the host: do
# not download its binary into the image.
RUN CYPRESS_INSTALL_BINARY=0 npm ci

ARG VITE_API_URL=http://localhost:8000
ARG VITE_GATEWAY_SDK_URL=http://localhost:8091
ENV VITE_API_URL=${VITE_API_URL} \
    VITE_GATEWAY_SDK_URL=${VITE_GATEWAY_SDK_URL}

COPY . .
RUN npm run build


FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app

# vite is a devDependency, so node_modules comes from the build stage.
COPY --from=build --chown=node:node /app/package.json /app/vite.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# The official image ships the unprivileged `node` user.
USER node
EXPOSE 5173

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:5173/ || exit 1

CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "5173"]
