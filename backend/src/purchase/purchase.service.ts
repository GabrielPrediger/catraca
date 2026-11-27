import { Injectable, Logger } from '@nestjs/common';
import { createId } from '../db/id';
import { DatabaseService } from '../db/database.service';
import { GatewayService } from '../gateway/gateway.service';
import { gerarCodigo } from './code';
import { EventoIndisponivelError, SemVagaError } from './errors';

export type TicketChannel = 'WEB' | 'PARTNER';
export type TicketStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'REFUNDED';

export type ComprarInput = {
  eventId: string;
  buyerEmail: string;
  cardNumber: string;
  participantId: string | null;
  channel: TicketChannel;
};

export type TicketDto = {
  id: string;
  eventId: string;
  code: string;
  buyerEmail: string;
  participantId: string | null;
  priceCentsAtPurchase: number;
  status: TicketStatus;
  channel: TicketChannel;
  checkedIn: boolean;
};

type TicketRow = {
  id: string;
  event_id: string;
  code: string;
  buyer_email: string;
  participant_id: string | null;
  price_cents_at_purchase: number;
  card_last4: string;
  status: TicketStatus;
  channel: TicketChannel;
  checked_in: boolean;
};

function toDto(row: TicketRow): TicketDto {
  return {
    id: row.id,
    eventId: row.event_id,
    code: row.code,
    buyerEmail: row.buyer_email,
    participantId: row.participant_id,
    priceCentsAtPurchase: row.price_cents_at_purchase,
    status: row.status,
    channel: row.channel,
    checkedIn: row.checked_in,
  };
}

@Injectable()
export class PurchaseService {
  private readonly logger = new Logger(PurchaseService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly gateway: GatewayService,
  ) {}

  async vagasOcupadas(eventId: string): Promise<number> {
    const { rows } = await this.db.query<{ count: string }>(
      `SELECT count(*) FROM tickets WHERE event_id = $1 AND status IN ('PENDING', 'CONFIRMED')`,
      [eventId],
    );
    return Number(rows[0].count);
  }

  async vagasDisponiveis(eventId: string): Promise<number> {
    const { rows } = await this.db.query<{ capacity: number; status: string }>(
      'SELECT capacity, status FROM events WHERE id = $1',
      [eventId],
    );
    if (!rows[0]) return 0;
    if (rows[0].status === 'CANCELLED') return 0;
    const ocupadas = await this.vagasOcupadas(eventId);
    return Math.max(rows[0].capacity - ocupadas, 0);
  }

  /**
   * Único caminho de criação de ingresso no sistema (consumido por F04 e F05).
   *
   * A exclusividade sob concorrência (R07) vem de um lock de linha no evento
   * (`SELECT ... FOR UPDATE`) dentro da MESMA transação que conta as vagas e grava o ingresso:
   * nenhuma outra compra do mesmo evento consegue entrar nesse intervalo. Ver spec de F03 para
   * a justificativa de não usar optimistic concurrency aqui.
   */
  async comprar(input: ComprarInput): Promise<TicketDto> {
    const ticket = await this.db.withTransaction(async (client) => {
      const eventRes = await client.query(
        `SELECT id, capacity, status, price_cents FROM events WHERE id = $1 FOR UPDATE`,
        [input.eventId],
      );
      const event = eventRes.rows[0];
      if (!event || event.status !== 'PUBLISHED') {
        throw new EventoIndisponivelError();
      }

      const ocupadasRes = await client.query(
        `SELECT count(*) FROM tickets WHERE event_id = $1 AND status IN ('PENDING', 'CONFIRMED')`,
        [input.eventId],
      );
      const ocupadas = Number(ocupadasRes.rows[0].count);
      if (ocupadas >= event.capacity) {
        throw new SemVagaError();
      }

      let code = gerarCodigo();
      for (let tentativas = 0; tentativas < 5; tentativas += 1) {
        const existing = await client.query('SELECT 1 FROM tickets WHERE code = $1', [code]);
        if (existing.rows.length === 0) break;
        code = gerarCodigo();
      }

      const id = createId();
      const insertRes = await client.query(
        `INSERT INTO tickets
           (id, event_id, code, buyer_email, participant_id, price_cents_at_purchase, card_last4, status, channel)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', $8) RETURNING *`,
        [
          id,
          input.eventId,
          code,
          input.buyerEmail,
          input.participantId,
          event.price_cents,
          input.cardNumber.slice(-4),
          input.channel,
        ],
      );
      return toDto(insertRes.rows[0]);
    });

    const { aprovado, atrasoMs } = this.gateway.decidir(input.cardNumber);
    this.gateway.agendar(() => {
      this.aplicarRespostaDoGateway(ticket.id, aprovado).catch((err) =>
        this.logger.error('Falha ao aplicar resposta do gateway', err),
      );
    }, atrasoMs);

    return ticket;
  }

  /**
   * Chamado pelo gateway simulado, de forma assíncrona. Se o ticket não estiver mais PENDING
   * (porque o evento foi cancelado nesse meio-tempo — ver F07), a resposta é descartada: é essa
   * checagem, sozinha, que implementa "resposta tardia do gateway não muda nada" (R11).
   */
  async aplicarRespostaDoGateway(ticketId: string, aprovado: boolean) {
    await this.db.withTransaction(async (client) => {
      const res = await client.query('SELECT id, status FROM tickets WHERE id = $1 FOR UPDATE', [
        ticketId,
      ]);
      const ticket = res.rows[0];
      if (!ticket || ticket.status !== 'PENDING') {
        return;
      }
      await client.query('UPDATE tickets SET status = $2, updated_at = now() WHERE id = $1', [
        ticketId,
        aprovado ? 'CONFIRMED' : 'DECLINED',
      ]);
    });
  }

  async listarPorParticipante(participantId: string) {
    const { rows } = await this.db.query<
      TicketRow & { event_name: string; event_starts_at: Date }
    >(
      `SELECT t.*, e.name AS event_name, e.starts_at AS event_starts_at
       FROM tickets t JOIN events e ON e.id = t.event_id
       WHERE t.participant_id = $1 ORDER BY t.created_at DESC`,
      [participantId],
    );
    return rows.map((row) => ({
      ...toDto(row),
      event: { id: row.event_id, name: row.event_name, startsAt: row.event_starts_at },
    }));
  }

  async buscarPorId(ticketId: string): Promise<TicketDto | null> {
    const { rows } = await this.db.query<TicketRow>('SELECT * FROM tickets WHERE id = $1', [
      ticketId,
    ]);
    return rows[0] ? toDto(rows[0]) : null;
  }

  /** Painel (F06): os seis números do evento. */
  async painel(eventId: string) {
    const { rows } = await this.db.query<{
      confirmados: string;
      pendentes: string;
      checkins: string;
      estornados: string;
      receita: string | null;
    }>(
      // "Ter passado pelo check-in não é um status: é uma informação à parte" (brief) — por isso
      // o check-in conta por "checked_in", independente do status atual do ingresso: mesmo um
      // ingresso que foi check-in e depois teve o evento cancelado (virando "estornado") continua
      // contando aqui, porque o check-in em si já aconteceu e é irreversível.
      `SELECT
         count(*) FILTER (WHERE status = 'CONFIRMED') AS confirmados,
         count(*) FILTER (WHERE status = 'PENDING') AS pendentes,
         count(*) FILTER (WHERE checked_in) AS checkins,
         count(*) FILTER (WHERE status = 'REFUNDED') AS estornados,
         sum(price_cents_at_purchase) FILTER (WHERE status = 'CONFIRMED') AS receita
       FROM tickets WHERE event_id = $1`,
      [eventId],
    );
    const r = rows[0];
    return {
      confirmados: Number(r.confirmados),
      pendentes: Number(r.pendentes),
      checkins: Number(r.checkins),
      vagasDisponiveis: await this.vagasDisponiveis(eventId),
      receitaCents: Number(r.receita ?? 0),
      estornados: Number(r.estornados),
    };
  }

  /**
   * Check-in (F06): cadeia de prioridade exata de R10.
   *
   * `FOR UPDATE` no ingresso pelo mesmo motivo do lock em `comprar` (R07): sem ele, dois check-ins
   * do MESMO código quase ao mesmo tempo poderiam ambos ler `checked_in = false` antes que
   * qualquer um dos dois tivesse committado o `UPDATE`, e os dois responderiam "Entrada liberada"
   * — um double check-in. O enunciado não descreve esse cenário explicitamente (R10 é sobre qual
   * mensagem mostrar, não sobre concorrência), mas é a mesma classe de problema que R07 resolve
   * para vagas, e a correção é igualmente barata aqui.
   */
  async checkin(eventId: string, code: string) {
    return this.db.withTransaction(async (client) => {
      const ticketRes = await client.query(
        'SELECT * FROM tickets WHERE code = $1 AND event_id = $2 FOR UPDATE',
        [code, eventId],
      );
      const ticket = ticketRes.rows[0];
      const eventRes = await client.query('SELECT status FROM events WHERE id = $1', [eventId]);
      const event = eventRes.rows[0];

      if (!ticket) {
        return { mensagem: 'Ingresso inválido para este evento' as const };
      }
      if (event.status === 'CANCELLED') {
        return { mensagem: 'Evento cancelado' as const };
      }
      if (ticket.status !== 'CONFIRMED') {
        return { mensagem: 'Ingresso não confirmado' as const };
      }
      if (ticket.checked_in) {
        return { mensagem: 'Ingresso já utilizado' as const };
      }
      await client.query(
        'UPDATE tickets SET checked_in = true, checked_in_at = now(), updated_at = now() WHERE id = $1',
        [ticket.id],
      );
      return { mensagem: 'Entrada liberada' as const };
    });
  }
}
