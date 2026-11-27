import { INestApplication } from '@nestjs/common';
import { buildApp, limparBanco, criarOrganizador, dataFutura, criarTicketDireto } from './utils';
import { DatabaseService } from "../src/db/database.service";
import { EventsService } from '../src/events/events.service';

describe('F02 — Eventos e Gestão', () => {
  let app: INestApplication;
  let db: DatabaseService;
  let events: EventsService;

  beforeAll(async () => {
    ({ app, db } = await buildApp());
    events = app.get(EventsService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparBanco(db);
  });

  it('C1 — data no passado é rejeitada ao criar e ao editar', async () => {
    const { agent } = await criarOrganizador(app);
    const ontem = new Date(Date.now() - 86400000).toISOString();

    const create = await agent
      .post('/events')
      .send({ name: 'x', startsAt: ontem, location: 'x', capacity: 1, priceCents: 100 });
    expect(create.status).toBe(400);

    const ok = await agent
      .post('/events')
      .send({ name: 'x', startsAt: dataFutura(), location: 'x', capacity: 1, priceCents: 100 });
    const update = await agent.patch(`/events/${ok.body.id}`).send({ startsAt: ontem });
    expect(update.status).toBe(400);
  });

  it('C2 — rascunho fica fora da listagem de à venda; publicado aparece', async () => {
    // Via EventsService.findSellable() diretamente, não HTTP: a rota pública que expõe isso
    // (`GET /vitrine/events`) é dona de F04 (wave 5, paralela) — aqui o que F02 garante é a
    // query em si (R02: só publicado e não cancelado some/aparece), que já existe desde esta
    // wave. O teste HTTP end-to-end da rota correspondente fica em F04 (me-purchases.e2e-spec.ts).
    const { agent } = await criarOrganizador(app);
    const create = await agent
      .post('/events')
      .send({ name: 'x', startsAt: dataFutura(), location: 'x', capacity: 1, priceCents: 100 });

    const antes = await events.findSellable();
    expect(antes.find((e) => e.id === create.body.id)).toBeUndefined();

    await agent.post(`/events/${create.body.id}/publish`);
    const depois = await events.findSellable();
    expect(depois.find((e) => e.id === create.body.id)).toBeDefined();
  });

  it('C3 — reduzir lotação abaixo de vagas ocupadas é rejeitado; aumentar é aceito', async () => {
    const { agent } = await criarOrganizador(app);
    const create = await agent
      .post('/events')
      .send({ name: 'x', startsAt: dataFutura(), location: 'x', capacity: 5, priceCents: 100 });
    await agent.post(`/events/${create.body.id}/publish`);

    await criarTicketDireto(db, {
      eventId: create.body.id,
      code: 'ABCDEFGH',
      buyerEmail: 'a@a.com',
      priceCentsAtPurchase: 100,
      status: 'CONFIRMED',
    });
    await criarTicketDireto(db, {
      eventId: create.body.id,
      code: 'IJKLMNOP',
      buyerEmail: 'b@b.com',
      priceCentsAtPurchase: 100,
      status: 'CONFIRMED',
    });

    // ocupadas = 2; capacity:1 é um valor válido (R01 só exige >= 1), mas ainda assim
    // menor que as vagas já ocupadas — é isso que a R03 proíbe.
    const reduzir = await agent.patch(`/events/${create.body.id}`).send({ capacity: 1 });
    expect(reduzir.status).toBe(422);

    const aumentar = await agent.patch(`/events/${create.body.id}`).send({ capacity: 10 });
    expect(aumentar.status).toBe(200);
  });

  it('C6 — organizador não acessa evento de outro organizador', async () => {
    const { agent: a } = await criarOrganizador(app, 'orgA@test.com');
    const { agent: b } = await criarOrganizador(app, 'orgB@test.com');
    const create = await a
      .post('/events')
      .send({ name: 'x', startsAt: dataFutura(), location: 'x', capacity: 1, priceCents: 100 });

    const res = await b.get(`/events/${create.body.id}`);
    expect(res.status).toBe(404);
  });

  it('cancelamento é irreversível', async () => {
    const { agent } = await criarOrganizador(app);
    const create = await agent
      .post('/events')
      .send({ name: 'x', startsAt: dataFutura(), location: 'x', capacity: 1, priceCents: 100 });
    await agent.post(`/events/${create.body.id}/publish`);
    await agent.post(`/events/${create.body.id}/cancel`);

    const update = await agent.patch(`/events/${create.body.id}`).send({ name: 'y' });
    expect(update.status).toBe(422);

    const publish = await agent.post(`/events/${create.body.id}/publish`);
    expect(publish.status).toBe(422);
  });
});
