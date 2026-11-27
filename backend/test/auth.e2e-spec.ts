import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { buildApp, limparBanco, criarOrganizador, criarParticipante } from './utils';
import { DatabaseService } from "../src/db/database.service";

describe('F01 — Contas e Autenticação', () => {
  let app: INestApplication;
  let db: DatabaseService;

  beforeAll(async () => {
    ({ app, db } = await buildApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparBanco(db);
  });

  it('C1 — participante cria conta, loga e vê a própria sessão', async () => {
    const { agent } = await criarParticipante(app, 'ana@test.com');
    const me = await agent.get('/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.role).toBe('PARTICIPANT');
  });

  it('C3 — participante não acessa rota de organizador', async () => {
    const { agent } = await criarParticipante(app, 'bob@test.com');
    const res = await agent.post('/events').send({
      name: 'x',
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      location: 'x',
      capacity: 1,
      priceCents: 100,
    });
    expect(res.status).toBe(403);
  });

  // O terceiro caso de F01.C3 ("organizador não acessa rota de participante") é verificado em
  // F04 (me-purchases.e2e-spec.ts, "[cross]"), não aqui: a única rota de participante que existe
  // (`/me/tickets`) é dona de F04 (wave 5, paralela) — testá-la aqui prenderia F01 (wave 1) a uma
  // rota que só existe três waves depois.

  it('sem sessão, rota protegida responde 401', async () => {
    const res = await request(app.getHttpServer()).get('/events');
    expect(res.status).toBe(401);
  });
});
