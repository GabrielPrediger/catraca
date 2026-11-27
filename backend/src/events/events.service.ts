import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { createId } from '../db/id';
import { DatabaseService } from '../db/database.service';
import { CreateEventDto, UpdateEventDto } from './dto';

export type EventRow = {
  id: string;
  organizer_id: string;
  name: string;
  starts_at: Date;
  location: string;
  capacity: number;
  price_cents: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED';
  cancelled_at: Date | null;
};

export type EventDto = {
  id: string;
  organizerId: string;
  name: string;
  startsAt: Date;
  location: string;
  capacity: number;
  priceCents: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED';
};

function toDto(row: EventRow): EventDto {
  return {
    id: row.id,
    organizerId: row.organizer_id,
    name: row.name,
    startsAt: row.starts_at,
    location: row.location,
    capacity: row.capacity,
    priceCents: row.price_cents,
    status: row.status,
  };
}

@Injectable()
export class EventsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly emitter: EventEmitter2,
  ) {}

  /**
   * R05 — vagas ocupadas = pendentes + confirmados. Usado por F02 (R03) e consultado por F06.
   *
   * Nota (achado da avaliação independente de F03): `PurchaseService` tem uma query idêntica a
   * esta — ver `docs/decisoes/duplicacao-vagas-ocupadas.md` para por que NÃO delegamos uma na
   * outra (inverteria a dependência F02→F03 do PRD) e por que a duplicação, aqui, é o trade-off
   * aceito em vez do bug maior.
   */
  async vagasOcupadas(eventId: string): Promise<number> {
    const { rows } = await this.db.query<{ count: string }>(
      `SELECT count(*) FROM tickets WHERE event_id = $1 AND status IN ('PENDING', 'CONFIRMED')`,
      [eventId],
    );
    return Number(rows[0].count);
  }

  async vagasDisponiveis(eventId: string): Promise<number> {
    const event = await this.findByIdOrThrow(eventId);
    if (event.status === 'CANCELLED') return 0;
    const ocupadas = await this.vagasOcupadas(eventId);
    return Math.max(event.capacity - ocupadas, 0);
  }

  private assertFutureDate(iso: string) {
    if (new Date(iso).getTime() <= Date.now()) {
      throw new BadRequestException('A data de início precisa estar no futuro');
    }
  }

  private async findByIdOrThrow(eventId: string): Promise<EventDto> {
    const { rows } = await this.db.query<EventRow>('SELECT * FROM events WHERE id = $1', [
      eventId,
    ]);
    if (!rows[0]) {
      throw new NotFoundException('Evento não encontrado');
    }
    return toDto(rows[0]);
  }

  async create(organizerId: string, dto: CreateEventDto) {
    this.assertFutureDate(dto.startsAt);
    const id = createId();
    const { rows } = await this.db.query<EventRow>(
      `INSERT INTO events (id, organizer_id, name, starts_at, location, capacity, price_cents, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT') RETURNING *`,
      [id, organizerId, dto.name, dto.startsAt, dto.location, dto.capacity, dto.priceCents],
    );
    return toDto(rows[0]);
  }

  /** Lança 404 se o evento não existe ou não pertence a este organizador (R13). */
  async assertOwnership(eventId: string, organizerId: string): Promise<EventDto> {
    const { rows } = await this.db.query<EventRow>(
      'SELECT * FROM events WHERE id = $1 AND organizer_id = $2',
      [eventId, organizerId],
    );
    if (!rows[0]) {
      throw new NotFoundException('Evento não encontrado');
    }
    return toDto(rows[0]);
  }

  async update(eventId: string, organizerId: string, dto: UpdateEventDto) {
    const event = await this.assertOwnership(eventId, organizerId);
    if (event.status === 'CANCELLED') {
      throw new UnprocessableEntityException('Evento cancelado não pode ser editado');
    }
    if (dto.startsAt) {
      this.assertFutureDate(dto.startsAt);
    }
    if (dto.capacity !== undefined) {
      const ocupadas = await this.vagasOcupadas(eventId);
      if (dto.capacity < ocupadas) {
        throw new UnprocessableEntityException(
          'A lotação não pode ficar menor que as vagas ocupadas',
        );
      }
    }
    const { rows } = await this.db.query<EventRow>(
      `UPDATE events SET
         name = COALESCE($2, name),
         starts_at = COALESCE($3, starts_at),
         location = COALESCE($4, location),
         capacity = COALESCE($5, capacity),
         price_cents = COALESCE($6, price_cents),
         updated_at = now()
       WHERE id = $1 RETURNING *`,
      [
        eventId,
        dto.name ?? null,
        dto.startsAt ?? null,
        dto.location ?? null,
        dto.capacity ?? null,
        dto.priceCents ?? null,
      ],
    );
    return toDto(rows[0]);
  }

  async publish(eventId: string, organizerId: string) {
    const event = await this.assertOwnership(eventId, organizerId);
    if (event.status === 'CANCELLED') {
      throw new UnprocessableEntityException('Evento cancelado não pode ser republicado');
    }
    const { rows } = await this.db.query<EventRow>(
      `UPDATE events SET status = 'PUBLISHED', updated_at = now() WHERE id = $1 RETURNING *`,
      [eventId],
    );
    return toDto(rows[0]);
  }

  async cancel(eventId: string, organizerId: string) {
    const event = await this.assertOwnership(eventId, organizerId);
    if (event.status !== 'PUBLISHED') {
      throw new UnprocessableEntityException('Só é possível cancelar um evento publicado');
    }
    const { rows } = await this.db.query<EventRow>(
      `UPDATE events SET status = 'CANCELLED', cancelled_at = now(), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [eventId],
    );
    // F07 escuta este evento para liquidar os ingressos.
    this.emitter.emit('event.cancelled', { eventId });
    return toDto(rows[0]);
  }

  async get(eventId: string, organizerId: string) {
    return this.assertOwnership(eventId, organizerId);
  }

  async listOwned(organizerId: string) {
    const { rows } = await this.db.query<EventRow>(
      'SELECT * FROM events WHERE organizer_id = $1 ORDER BY created_at DESC',
      [organizerId],
    );
    return rows.map(toDto);
  }

  /** Eventos à venda: publicados e não cancelados. Consumido por F04 (vitrine) e F05 (API). */
  async findSellable() {
    const { rows } = await this.db.query<EventRow>(
      `SELECT * FROM events WHERE status = 'PUBLISHED' ORDER BY starts_at ASC`,
    );
    const withSeats = await Promise.all(
      rows.map(async (row) => {
        const dto = toDto(row);
        return {
          id: dto.id,
          name: dto.name,
          startsAt: dto.startsAt,
          location: dto.location,
          priceCents: dto.priceCents,
          availableSeats: await this.vagasDisponiveis(dto.id),
        };
      }),
    );
    return withSeats;
  }

  async findSellableById(eventId: string) {
    const { rows } = await this.db.query<EventRow>('SELECT * FROM events WHERE id = $1', [
      eventId,
    ]);
    if (!rows[0] || rows[0].status !== 'PUBLISHED') {
      return null;
    }
    return toDto(rows[0]);
  }
}
