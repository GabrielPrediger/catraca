/* eslint-disable no-console */
// Aplica src/db/schema.sql no banco (idempotente: tudo "IF NOT EXISTS"). Roda no startup do
// container, antes do servidor subir — é o "comando de migração" do harness.
import { readFileSync } from 'fs';
import { join } from 'path';
import { Pool } from 'pg';

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const sql = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  await pool.query(sql);
  await pool.end();
  console.log('Schema aplicado.');
}

main().catch((err) => {
  console.error('Falha ao aplicar o schema:', err);
  process.exit(1);
});
