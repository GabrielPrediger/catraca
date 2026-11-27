import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';

/**
 * Wrapper fino sobre "pg" (node-postgres) — ver docs/decisoes/sem-prisma.md para o porquê de não
 * usar um ORM com engine binário neste ambiente. `withTransaction` é a base de toda a garantia de
 * concorrência do projeto (R07, R11): o client pego aqui é o mesmo usado por um `SELECT ... FOR
 * UPDATE` seguido do resto da transação, dentro da MESMA conexão.
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly pool: Pool;

  constructor() {
    this.pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }

  async query<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ): Promise<{ rows: T[] }> {
    const res = await this.pool.query(text, params);
    return { rows: res.rows as T[] };
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
