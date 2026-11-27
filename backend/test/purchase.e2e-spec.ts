import { INestApplication } from '@nestjs/common';
import { buildApp, limparBanco, criarOrganizador, criarEventoPublicado } from './utils';
import { DatabaseService } from "../src/db/database.service";
import { PurchaseService } from '../src/purchase/purchase.service';

describe('F03 — Compra e Vagas (motor)', () => {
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

  it('C1 — vagas batem com a fórmula', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 2 });
    await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    const disponiveis = await purchases.vagasDisponiveis(eventId);
    expect(disponiveis).toBe(1);
  });

  it('C3 — sold_out sem gravar nada além dos que couberam', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 1 });
    await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    await expect(
      purchases.comprar({
        eventId,
        buyerEmail: 'b@b.com',
        cardNumber: '4000000000000001',
        participantId: null,
        channel: 'WEB',
      }),
    ).rejects.toThrow('sold_out');
    const { rows } = await db.query<{ count: string }>(
      'SELECT count(*) FROM tickets WHERE event_id = $1',
      [eventId],
    );
    expect(Number(rows[0].count)).toBe(1);
  });

  it('C4 [cross] — 30 compras simultâneas, lotação 5, exatamente 5 sucesso e 25 sold_out', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5 });

    const resultados = await Promise.allSettled(
      Array.from({ length: 30 }, (_, i) =>
        purchases.comprar({
          eventId,
          buyerEmail: `carga${i}@test.com`,
          cardNumber: '4000000000000001',
          participantId: null,
          channel: i % 2 === 0 ? 'WEB' : 'PARTNER',
        }),
      ),
    );

    const sucesso = resultados.filter((r) => r.status === 'fulfilled').length;
    const falha = resultados.filter((r) => r.status === 'rejected').length;
    expect(sucesso).toBe(5);
    expect(falha).toBe(25);

    const ocupadas = await purchases.vagasOcupadas(eventId);
    expect(ocupadas).toBe(5);
  }, 30000);

  it('C5 — gateway aprova/recusa e recusa libera a vaga', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 1 });
    const ticket = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000002', // recusa
      participantId: null,
      channel: 'WEB',
    });

    await new Promise((resolve) => setTimeout(resolve, 150));

    const final = await purchases.buscarPorId(ticket.id);
    expect(final?.status).toBe('DECLINED');
    const disponiveis = await purchases.vagasDisponiveis(eventId);
    expect(disponiveis).toBe(1);
  });

  it('C6 — código nunca repete', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 50 });
    const tickets = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        purchases.comprar({
          eventId,
          buyerEmail: `t${i}@test.com`,
          cardNumber: '4000000000000001',
          participantId: null,
          channel: 'WEB',
        }),
      ),
    );
    const codes = new Set(tickets.map((t) => t.code));
    expect(codes.size).toBe(50);
  }, 30000);

  it('C7 — preço gravado é o vigente no momento da compra', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5, priceCents: 1000 });
    const t1 = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    await agent.patch(`/events/${eventId}`).send({ priceCents: 2000 });
    const t2 = await purchases.comprar({
      eventId,
      buyerEmail: 'b@b.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    expect(t1.priceCentsAtPurchase).toBe(1000);
    expect(t2.priceCentsAtPurchase).toBe(2000);
  });
});
