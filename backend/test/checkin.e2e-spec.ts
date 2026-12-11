import { INestApplication } from '@nestjs/common';
import { buildApp, limparBanco, criarOrganizador, criarEventoPublicado } from './utils';
import { DatabaseService } from "../src/db/database.service";
import { PurchaseService } from '../src/purchase/purchase.service';

describe('F06 — Check-in e Painel', () => {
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

  it('C1/C2 — as cinco mensagens de check-in, na ordem certa', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5 });

    const confirmado = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    // Final 0004 = recusa, mas no "range lento" (30-40s reais; ~300-400ms em fast mode) —
    // ao contrário de um cartão não reconhecido (que cai no default RÁPIDO), esse continua
    // PENDING durante toda a espera abaixo, o que é o que este teste precisa verificar.
    const pendente = await purchases.comprar({
      eventId,
      buyerEmail: 'b@b.com',
      cardNumber: '4000000000000004',
      participantId: null,
      channel: 'WEB',
    });
    await new Promise((r) => setTimeout(r, 150));

    const inexistente = await agent.post(`/events/${eventId}/checkin`).send({ code: 'ZZZZZZZZ' });
    expect(inexistente.body.mensagem).toBe('Ingresso inválido para este evento');

    const naoConfirmado = await agent
      .post(`/events/${eventId}/checkin`)
      .send({ code: pendente.code });
    expect(naoConfirmado.body.mensagem).toBe('Ingresso não confirmado');

    const liberado = await agent
      .post(`/events/${eventId}/checkin`)
      .send({ code: confirmado.code });
    expect(liberado.body.mensagem).toBe('Entrada liberada');

    const jaUsado = await agent
      .post(`/events/${eventId}/checkin`)
      .send({ code: confirmado.code });
    expect(jaUsado.body.mensagem).toBe('Ingresso já utilizado');
  });

  it('C3 — o painel bate com o estado real', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5, priceCents: 1000 });

    const confirmado = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    // Mesmo raciocínio do teste C1/C2: cartão com final lento (0004) permanece PENDING
    // durante a janela de espera deste teste.
    await purchases.comprar({
      eventId,
      buyerEmail: 'b@b.com',
      cardNumber: '4000000000000004',
      participantId: null,
      channel: 'WEB',
    });
    await new Promise((r) => setTimeout(r, 150));
    await agent.post(`/events/${eventId}/checkin`).send({ code: confirmado.code });

    const painel = await agent.get(`/events/${eventId}/painel`);
    expect(painel.body).toMatchObject({
      confirmados: 1,
      pendentes: 1,
      checkins: 1,
      vagasDisponiveis: 3,
      receitaCents: 1000,
      estornados: 0,
    });
  });

  it('C4 [cross] — cancelamento aparece no check-in e no painel', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5, priceCents: 1000 });
    const confirmado = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    const pendente = await purchases.comprar({
      eventId,
      buyerEmail: 'b@b.com',
      cardNumber: '4000000000000004', // final lento: continua PENDING até o cancelamento
      participantId: null,
      channel: 'WEB',
    });
    await new Promise((r) => setTimeout(r, 150));

    // Check-in enquanto o evento ainda está publicado: deve "pegar" e ficar registrado.
    const checkinAntes = await agent
      .post(`/events/${eventId}/checkin`)
      .send({ code: confirmado.code });
    expect(checkinAntes.body.mensagem).toBe('Entrada liberada');

    await agent.post(`/events/${eventId}/cancel`);
    // R11: a liquidação (confirmado -> estornado, pendente -> cancelado) é assíncrona, em até 10s.
    await new Promise((r) => setTimeout(r, 100));

    // Depois de cancelado, uma TENTATIVA de check-in (mesmo ingresso ou outro) nunca mais libera
    // entrada — "Evento cancelado" vem antes de qualquer outra checagem na cadeia de prioridade.
    const checkinDepois = await agent
      .post(`/events/${eventId}/checkin`)
      .send({ code: pendente.code });
    expect(checkinDepois.body.mensagem).toBe('Evento cancelado');

    const painel = await agent.get(`/events/${eventId}/painel`);
    expect(painel.body.estornados).toBe(1); // o confirmado virou estornado
    expect(painel.body.pendentes).toBe(0); // o pendente virou cancelado
    // Check-in é um fato à parte do status (brief) — o check-in feito ANTES do cancelamento
    // continua contando no painel mesmo depois do ingresso virar "estornado".
    expect(painel.body.checkins).toBe(1);
  });

  it('C6 — dois check-ins simultâneos do mesmo código não liberam duas entradas (mesma classe de R07)', async () => {
    const { agent } = await criarOrganizador(app);
    const eventId = await criarEventoPublicado(app, agent, { capacity: 5 });
    const confirmado = await purchases.comprar({
      eventId,
      buyerEmail: 'a@a.com',
      cardNumber: '4000000000000001',
      participantId: null,
      channel: 'WEB',
    });
    await new Promise((r) => setTimeout(r, 150));

    // Chamando o service diretamente (duas conexões de pool distintas, sem passar pelo agent HTTP
    // com keep-alive único, que poderia serializar as duas requisições por fora).
    const [r1, r2] = await Promise.all([
      purchases.checkin(eventId, confirmado.code),
      purchases.checkin(eventId, confirmado.code),
    ]);
    const mensagens = [r1.mensagem, r2.mensagem].sort();
    // Esperado: uma "Entrada liberada" e uma "Ingresso já utilizado".
    expect(mensagens).toEqual(['Entrada liberada', 'Ingresso já utilizado']);
  });

  it('C5 [cross] — organizador B não acessa painel/check-in de evento de A', async () => {
    const { agent: a } = await criarOrganizador(app, 'orgA2@test.com');
    const { agent: b } = await criarOrganizador(app, 'orgB2@test.com');
    const eventId = await criarEventoPublicado(app, a, { capacity: 1 });

    expect((await b.get(`/events/${eventId}/painel`)).status).toBe(404);
    expect((await b.post(`/events/${eventId}/checkin`).send({ code: 'X' })).status).toBe(404);
  });
});
