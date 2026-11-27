import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DatabaseService } from '../db/database.service';

/**
 * F07 — liquida os ingressos de um evento cancelado: pendentes -> cancelados,
 * confirmados -> estornados. Dispara a partir do evento `event.cancelled` emitido por
 * EventsService.cancel() (F02). Ver spec de F07 para por que a trava contra resposta tardia do
 * gateway não precisa de código novo aqui (já vive em PurchaseService.aplicarRespostaDoGateway).
 */
@Injectable()
export class CancellationListener {
  private readonly logger = new Logger(CancellationListener.name);

  constructor(private readonly db: DatabaseService) {}

  @OnEvent('event.cancelled')
  async liquidar(payload: { eventId: string }) {
    try {
      await this.db.withTransaction(async (client) => {
        await client.query('SELECT id FROM tickets WHERE event_id = $1 FOR UPDATE', [
          payload.eventId,
        ]);
        await client.query(
          `UPDATE tickets SET status = 'CANCELLED', updated_at = now()
           WHERE event_id = $1 AND status = 'PENDING'`,
          [payload.eventId],
        );
        await client.query(
          `UPDATE tickets SET status = 'REFUNDED', updated_at = now()
           WHERE event_id = $1 AND status = 'CONFIRMED'`,
          [payload.eventId],
        );
      });
    } catch (err) {
      this.logger.error(`Falha ao liquidar ingressos do evento ${payload.eventId}`, err as Error);
    }
  }
}
