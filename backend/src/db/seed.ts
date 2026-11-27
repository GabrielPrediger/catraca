/* eslint-disable no-console */
// Seed idempotente: 2 organizadores + 1 participante, sem nenhuma chave de pagamento real (ver
// AGENTS.md). Organizadores não se cadastram pelo produto (regra do enunciado) — só existem
// porque a seed os cria direto no banco. Roda no startup do container, depois do schema.
//
// Idempotência: ON CONFLICT (email) DO NOTHING — rodar a seed de novo sobre um banco que já tem
// esses e-mails não duplica nem falha.
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { Pool } from 'pg';

const SEED_PASSWORD = process.env.SEED_PASSWORD ?? 'catraca123';

type SeedUser = { email: string; name: string; role: 'ORGANIZER' | 'PARTICIPANT' };

const USERS: SeedUser[] = [
  { email: 'organizador1@catraca.dev', name: 'Organizador Um', role: 'ORGANIZER' },
  { email: 'organizador2@catraca.dev', name: 'Organizador Dois', role: 'ORGANIZER' },
  { email: 'participante@catraca.dev', name: 'Participante Teste', role: 'PARTICIPANT' },
];

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  for (const user of USERS) {
    const id = randomUUID();
    const { rowCount } = await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING`,
      [id, user.name, user.email, passwordHash, user.role],
    );
    console.log(rowCount ? `criado: ${user.email}` : `já existia: ${user.email}`);
  }

  await pool.end();
  console.log('Seed concluída.');
}

main().catch((err) => {
  console.error('Falha ao rodar a seed:', err);
  process.exit(1);
});
