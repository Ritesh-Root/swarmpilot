FROM oven/bun:1.3 AS base
WORKDIR /app

# Install dependencies
COPY package.json bun.lock* ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/ai-engine/package.json ./packages/ai-engine/
COPY packages/ui/package.json ./packages/ui/
RUN bun install --frozen-lockfile || bun install

# Copy source
COPY . .

# Build shared packages first
RUN cd packages/shared && bun run build

# Build web
RUN cd apps/web && bun run build

# Expose ports
EXPOSE 3001

# Run API server
CMD ["bun", "run", "--cwd", "apps/api", "src/index.ts"]
