FROM node:26-slim
RUN npm install -g pnpm@10.34.11
WORKDIR /app
# Install dependencies in a cached layer. Source comes from a bind mount in dev.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN pnpm install --frozen-lockfile
COPY . .