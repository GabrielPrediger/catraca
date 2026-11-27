FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 8080

# Sem engine de ORM nenhum para baixar (ver docs/decisoes/sem-prisma.md): o schema é aplicado via
# SQL puro (idempotente, "IF NOT EXISTS") e a seed via INSERT ... ON CONFLICT DO NOTHING.
CMD ["sh", "-c", "node dist/db/push-schema.js && node dist/db/seed.js && node dist/main.js"]
