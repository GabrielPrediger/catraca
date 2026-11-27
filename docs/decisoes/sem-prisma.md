# Por que não Prisma

A escolha inicial para a camada de dados foi Prisma (é o que `features/F0X-*/plano.md` descrevia
nas primeiras versões — alguns ainda mencionam "model Prisma" como artefato histórico da decisão
original, corrigido para refletir a tabela SQL real onde o texto dava a entender que o schema
ainda fosse gerenciado por um ORM). Foi abandonada no meio da implementação por uma limitação do
ambiente onde o backend foi desenvolvido/testado, não por uma limitação do Postgres ou do NestJS:

- O Prisma Client depende de um **engine binário** (`query-engine`/`schema-engine`) baixado de
  `binaries.prisma.sh` em tempo de `prisma generate` — mesmo com `--no-engine` e
  `previewFeatures: ["driverAdapters"]` (testado com `@prisma/adapter-pg`), o `schema-engine`
  continuava sendo necessário para aplicar o schema.
- Esse host estava bloqueado pela política de rede do ambiente de desenvolvimento (403 Forbidden,
  confirmado em várias variações da tentativa).

A alternativa foi trocar a camada de acesso a dados inteira por **`pg` (node-postgres) com SQL
puro**: `backend/src/db/schema.sql` (DDL idempotente, só `CREATE TABLE IF NOT EXISTS`), aplicado
por `backend/src/db/push-schema.ts`, e cada service (`auth`, `events`, `purchase`,
`cancellation.listener`) com suas próprias queries parametrizadas + um `toDto()` local fazendo o
mapeamento `snake_case` ↔ `camelCase`. `DatabaseService.withTransaction` encapsula
`BEGIN`/`COMMIT`/`ROLLBACK` manualmente — é o que sustenta o `SELECT ... FOR UPDATE` de F03 (ver
spec de F03).

## Por que isso é uma decisão aceitável (e não só um contorno)

- O contrato interno da API nunca expôs nenhum detalhe do Prisma (nenhum endpoint retorna um
  `PrismaClientKnownRequestError`, por exemplo) — a troca é inteiramente interna ao backend.
- SQL puro com queries parametrizadas elimina a classe inteira de bugs de SQL injection do mesmo
  jeito que um query builder/ORM eliminaria, só que sem o custo de build de um engine binário.
- Nenhuma regra de negócio (R01–R13) depende de uma feature específica do Prisma (migrations
  versionadas, por exemplo) — o enunciado nem pede migrations, só um schema aplicado no startup.

## Trade-off que isso custou

- Perdemos a geração automática de tipos TypeScript a partir do schema — cada `*Row`/`*Dto` é
  escrito à mão (ver qualquer `service.ts`). Pouco custo aqui porque o schema é pequeno (3
  tabelas).
- Migrations são só o `CREATE TABLE IF NOT EXISTS` do `schema.sql` — suficiente para o escopo do
  desafio (schema não muda depois de criado), mas não seria a escolha certa pra um produto real
  que precisasse evoluir o schema com histórico de migrations.
