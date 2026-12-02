FROM node:24-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN npm prune --omit=dev

# Stamp the release version into the package.json shipped in the image, so
# every version surface inside the container agrees with the release tag.
ARG APP_VERSION_ARG=0.0.0-develop
RUN npm pkg set version="${APP_VERSION_ARG}"

FROM node:24-alpine

ARG APP_VERSION_ARG=0.0.0-develop
ENV NODE_ENV=production
ENV APP_VERSION=$APP_VERSION_ARG

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./

CMD ["node", "dist/main"]
