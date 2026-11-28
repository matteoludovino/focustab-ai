# Build context: the repository root (the server bundles the shared/ types too).
#   docker build -f server/Dockerfile -t focustab-server .

FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci --workspace @focustab/server --include-workspace-root=false --ignore-scripts
COPY shared shared
COPY server server
WORKDIR /repo/server
RUN npx prisma generate && npm run build

FROM node:22-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY server/package.json server/
# Runtime packages only. Prisma's CLI stays: the container applies pending migrations before it starts.
# Our postinstall (prisma generate) is skipped, but Prisma's own must run: it fetches the schema engine
# `migrate deploy` uses.
RUN npm ci --workspace @focustab/server --include-workspace-root=false --omit=dev --ignore-scripts \
  && npm rebuild @prisma/engines prisma \
  && mkdir -p server/node_modules \
  && npm cache clean --force

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=deps /repo/node_modules node_modules
WORKDIR /repo/server
# npm can place a workspace's dependency under the workspace instead of the root.
COPY --from=deps /repo/server/node_modules node_modules
COPY server/package.json server/prisma.config.ts ./
COPY server/prisma prisma
COPY --from=build /repo/server/dist dist
USER node
EXPOSE 8060
# 384 MB of heap leaves room for the rest of the process on a 512 MB instance.
CMD ["sh", "-c", "/repo/node_modules/.bin/prisma migrate deploy && exec node --max-old-space-size=384 --enable-source-maps dist/main.js"]
