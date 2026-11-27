import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createId } from '../src/db/id';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DatabaseService } from '../src/db/database.service';

export async function buildApp(): Promise<{ app: INestApplication; db: DatabaseService }> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  const db = app.get(DatabaseService);
  return { app, db };
}

export async function limparBanco(db: DatabaseService) {
  await db.query('DELETE FROM tickets');
  await db.query('DELETE FROM events');
  await db.query('DELETE FROM users');
}

export async function criarOrganizador(
  app: INestApplication,
  email = `org-${Date.now()}-${Math.random()}@test.com`,
) {
  const agent = request.agent(app.getHttpServer());
  const db = app.get(DatabaseService);
  const bcrypt = await import('bcryptjs');
  const passwordHash = await bcrypt.hash('senha123', 10);
  const id = createId();
  await db.query(
    'INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
    [id, 'Organizador Teste', email, passwordHash, 'ORGANIZER'],
  );
  await agent.post('/auth/login').send({ email, password: 'senha123' });
  return { agent, userId: id, email };
}

export async function criarParticipante(
  app: INestApplication,
  email = `part-${Date.now()}-${Math.random()}@test.com`,
) {
  const agent = request.agent(app.getHttpServer());
  const res = await agent
    .post('/auth/signup')
    .send({ name: 'Participante Teste', email, password: 'senha123' });
  return { agent, userId: res.body.user.id, email };
}

export function dataFutura(diasAFrente = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + diasAFrente);
  return d.toISOString();
}

export async function criarEventoPublicado(
  app: INestApplication,
  agentOrganizador: ReturnType<typeof request.agent>,
  overrides: Partial<{ capacity: number; priceCents: number; name: string }> = {},
) {
  const res = await agentOrganizador.post('/events').send({
    name: overrides.name ?? 'Evento de Teste',
    startsAt: dataFutura(),
    location: 'Bar Teste',
    capacity: overrides.capacity ?? 5,
    priceCents: overrides.priceCents ?? 10000,
  });
  const eventId = res.body.id;
  await agentOrganizador.post(`/events/${eventId}/publish`);
  return eventId as string;
}

export async function criarTicketDireto(
  db: DatabaseService,
  opts: {
    eventId: string;
    code: string;
    status?: string;
    buyerEmail?: string;
    priceCentsAtPurchase?: number;
  },
) {
  const id = createId();
  await db.query(
    `INSERT INTO tickets
       (id, event_id, code, buyer_email, price_cents_at_purchase, card_last4, status, channel)
     VALUES ($1, $2, $3, $4, $5, '0001', $6, 'WEB')`,
    [
      id,
      opts.eventId,
      opts.code,
      opts.buyerEmail ?? 'seed@test.com',
      opts.priceCentsAtPurchase ?? 100,
      opts.status ?? 'CONFIRMED',
    ],
  );
  return id;
}
