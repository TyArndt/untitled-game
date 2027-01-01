FROM node:26-slim
RUN npm install -g pnpm@10.34.11
# Keep the package store inside the container, not in the bind-mounted project folder.
ENV npm_config_store_dir=/pnpm-store
WORKDIR /app
# Install dependencies in a cached layer. Source comes from a bind mount in dev.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN pnpm install --frozen-lockfile
COPY . .