import { INestApplication } from '@nestjs/common';
import { buildApp, limparBanco, criarOrganizador, criarParticipante, criarEventoPublicado } from './utils';
import { DatabaseService } from "../src/db/database.service";

describe('F04 — Vitrine e Meus Ingressos (rotas)', () => {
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
    process.env.GATEWAY_FAST_MODE = 'true';
  });

  it('C2 — sem vaga, a compra responde conflito (vira "Ingressos esgotados" no front)', async () => {
    const { agent: org } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, org, { capacity: 1 });
    const { agent: p1 } = await criarParticipante(app, 'p1@test.com');
    const { agent: p2 } = await criarParticipante(app, 'p2@test.com');

    const c1 = await p1.post('/me/purchases').send({ eventId, cardNumber: '4000000000000001' });
    expect(c1.status).toBe(201);
    const c2 = await p2.post('/me/purchases').send({ eventId, cardNumber: '4000000000000001' });
    expect(c2.status).toBe(409);
  });

  it('C3 — "Meus ingressos" mostra evento, status e código', async () => {
    const { agent: org } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, org, { capacity: 1 });
    const { agent: p } = await criarParticipante(app, 'p3@test.com');
    await p.post('/me/purchases').send({ eventId, cardNumber: '4000000000000001' });

    const meus = await p.get('/me/tickets');
    expect(meus.body).toHaveLength(1);
    expect(meus.body[0]).toMatchObject({ event: { id: eventId }, status: 'PENDING' });
    expect(meus.body[0].code).toHaveLength(8);
  });

  it('C4 [cross] — após cancelamento, evento some da vitrine e ingresso aparece estornado', async () => {
    const { agent: org } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, org, { capacity: 1, priceCents: 500 });
    const { agent: p } = await criarParticipante(app, 'p4@test.com');
    await p.post('/me/purchases').send({ eventId, cardNumber: '4000000000000001' });
    await new Promise((r) => setTimeout(r, 150));

    await org.post(`/events/${eventId}/cancel`);
    // R11: a liquidação (confirmado -> estornado) é assíncrona, em até 10s — não instantânea.
    await new Promise((r) => setTimeout(r, 100));

    const vitrine = await p.get('/vitrine/events');
    expect(vitrine.body.find((e: any) => e.id === eventId)).toBeUndefined();

    const meus = await p.get('/me/tickets');
    expect(meus.body[0].status).toBe('REFUNDED');
  });

  it('C5 [cross] — organizador não acessa "Meus ingressos" (rota de participante, R0: guard de papel de F01)', async () => {
    // O mecanismo (ParticipantGuard, backend/src/auth/role.guard.ts) é de F01 (wave 1); a rota
    // em si (`/me/tickets`) só existe a partir daqui (F04, wave 5) — por isso a combinação dos
    // dois só pode ser testada aqui, não em auth.e2e-spec.ts (ver comentário lá).
    const { agent: org } = await criarOrganizador(app, 'org-cross@test.com');
    const res = await org.get('/me/tickets');
    expect(res.status).toBe(403);
  });
});
