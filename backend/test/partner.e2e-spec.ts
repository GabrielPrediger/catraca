import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { buildApp, limparBanco, criarOrganizador, criarEventoPublicado } from './utils';
import { DatabaseService } from "../src/db/database.service";

const KEY = process.env.PARTNER_API_KEY ?? 'test-partner-key';

describe('F05 — API de Parceiros', () => {
  let app: INestApplication;
  let db: DatabaseService;

  beforeAll(async () => {
    process.env.PARTNER_API_KEY = KEY;
    process.env.GATEWAY_FAST_MODE = 'true';
    ({ app, db } = await buildApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparBanco(db);
  });

  it('C2 — 401 sem chave ou com chave errada, nas três rotas', async () => {
    const server = app.getHttpServer();
    expect((await request(server).get('/api/partner/events')).status).toBe(401);
    expect(
      (await request(server).get('/api/partner/events').set('X-Api-Key', 'errada')).status,
    ).toBe(401);
    expect((await request(server).get('/api/partner/tickets/x')).status).toBe(401);
    expect((await request(server).post('/api/partner/events/x/purchases')).status).toBe(401);
  });

  it('C3 [cross] — lista só eventos à venda, com availableSeats certo', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 3 });
    const res = await request(app.getHttpServer())
      .get('/api/partner/events')
      .set('X-Api-Key', KEY);
    expect(res.status).toBe(200);
    const evt = res.body.find((e: any) => e.id === eventId);
    expect(evt.availableSeats).toBe(3);
  });

  it('C1/C6 — compra e consulta seguem o contrato; corpo inválido dá 422', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 3 });
    const server = app.getHttpServer();

    const invalido = await request(server)
      .post(`/api/partner/events/${eventId}/purchases`)
      .set('X-Api-Key', KEY)
      .send({ buyerEmail: 'a@a.com', cardNumber: '123' });
    expect(invalido.status).toBe(422);
    expect(invalido.body).toEqual({ error: 'invalid_request' });

    const compra = await request(server)
      .post(`/api/partner/events/${eventId}/purchases`)
      .set('X-Api-Key', KEY)
      .send({ buyerEmail: 'a@a.com', cardNumber: '4000000000000001' });
    expect(compra.status).toBe(202);
    expect(compra.body.status).toBe('pending');

    const consulta = await request(server)
      .get(`/api/partner/tickets/${compra.body.ticketId}`)
      .set('X-Api-Key', KEY);
    expect(consulta.status).toBe(200);
    expect(consulta.body.code).toBe(compra.body.code);

    const inexistente = await request(server)
      .get('/api/partner/tickets/nao-existe')
      .set('X-Api-Key', KEY);
    expect(inexistente.status).toBe(404);
    expect(inexistente.body).toEqual({ error: 'ticket_not_found' });
  });

  it('C4 [cross] — compra pela API disputa vaga com compra pela vitrine', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 1 });
    const { agent: participante } = await (
      await import('./utils')
    ).criarParticipante(app, 'p@test.com');

    const [web, partner] = await Promise.allSettled([
      participante.post('/me/purchases').send({ eventId, cardNumber: '4000000000000001' }),
      request(app.getHttpServer())
        .post(`/api/partner/events/${eventId}/purchases`)
        .set('X-Api-Key', KEY)
        .send({ buyerEmail: 'x@x.com', cardNumber: '4000000000000001' }),
    ]);

    const statusCodes = [
      web.status === 'fulfilled' ? web.value.status : -1,
      partner.status === 'fulfilled' ? (partner.value as any).status : -1,
    ];
    const sucessos = statusCodes.filter((s) => s === 201 || s === 202).length;
    expect(sucessos).toBe(1);
  });

  it('C5 [cross] — evento cancelado responde 404 event_not_available', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 3 });
    await agent.post(`/events/${eventId}/cancel`);

    const res = await request(app.getHttpServer())
      .post(`/api/partner/events/${eventId}/purchases`)
      .set('X-Api-Key', KEY)
      .send({ buyerEmail: 'a@a.com', cardNumber: '4000000000000001' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'event_not_available' });
  });
});
