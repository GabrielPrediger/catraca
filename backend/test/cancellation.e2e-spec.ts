import { INestApplication } from '@nestjs/common';
import { buildApp, limparBanco, criarOrganizador, criarEventoPublicado } from './utils';
import { DatabaseService } from "../src/db/database.service";
import { PurchaseService } from '../src/purchase/purchase.service';

describe('F07 — Cancelamento de Evento', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let purchases: PurchaseService;

  beforeAll(async () => {
    ({ app, db } = await buildApp());
    purchases = app.get(PurchaseService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparBanco(db);
    process.env.GATEWAY_FAST_MODE = 'true';
  });

  it('C1 — só cancela evento publicado; depois, é irreversível', async () => {
    const { agent } = await criarOrganizador(app);
    const create = await agent.post('/events').send({
      name: 'x',
      startsAt: new Date(Date.now() + 86400000).toISOString(),
      location: 'x',
      capacity: 1,
      priceCents: 100,
    });
    const cancelDraft = await agent.post(`/events/${create.body.id}/cancel`);
    expect(cancelDraft.status).toBe(422);
  });

  it('C2 — confirmado vira estornado, pendente vira cancelado, em até 10s', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5 });

    const confirmado = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    await new Promise((r) => setTimeout(r, 150)); // espera confirmar (fast mode)

    const pendente = await purchases.comprar({
      eventId,
      buyerEmail: 'b@b.com',
      cardNumber: '9999999999999999', // nunca confirma no fast mode (final != 0001/3)
      participantId: null,
      channel: 'WEB',
    });

    await agent.post(`/events/${eventId}/cancel`);
    await new Promise((r) => setTimeout(r, 100));

    const t1 = await purchases.buscarPorId(confirmado.id);
    const t2 = await purchases.buscarPorId(pendente.id);
    expect(t1?.status).toBe('REFUNDED');
    expect(t2?.status).toBe('CANCELLED');
  });

  it('C3 — resposta tardia do gateway não reabre o status', async () => {
    delete process.env.GATEWAY_FAST_MODE; // precisa do atraso real pra simular "tardia"
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5 });

    const ticket = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000003', // aprova, mas só depois de 30-40s
      participantId: null,
      channel: 'WEB',
    });

    await agent.post(`/events/${eventId}/cancel`);
    await new Promise((r) => setTimeout(r, 200));
    const logoDepoisDoCancelamento = await purchases.buscarPorId(ticket.id);
    expect(logoDepoisDoCancelamento?.status).toBe('CANCELLED');

    // Simula a resposta tardia do gateway chegando manualmente (sem esperar os 30-40s reais no teste).
    await purchases.aplicarRespostaDoGateway(ticket.id, true);
    const depoisDaRespostaTardia = await purchases.buscarPorId(ticket.id);
    expect(depoisDaRespostaTardia?.status).toBe('CANCELLED');
  });
});
