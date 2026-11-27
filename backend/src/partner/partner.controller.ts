import { Body, Controller, Get, HttpCode, Param, Post, UseFilters, UseGuards } from '@nestjs/common';
import { EventsService } from '../events/events.service';
import { PurchaseService } from '../purchase/purchase.service';
import { EventoIndisponivelError, SemVagaError } from '../purchase/errors';
import { PartnerApiKeyGuard } from './partner-api-key.guard';
import { PartnerExceptionFilter } from './partner-exception.filter';
import { PartnerApiError } from './partner.errors';
import { PartnerPurchaseDto } from './dto';

/**
 * F05 — contrato fixo. Reutiliza EventsService.findSellable() (F02) e PurchaseService.comprar()
 * (F03) sem lógica de negócio nova: é o que garante que uma compra feita aqui disputa a mesma vaga
 * de uma compra feita na vitrine.
 */
@Controller('api/partner')
@UseGuards(PartnerApiKeyGuard)
@UseFilters(PartnerExceptionFilter)
export class PartnerController {
  constructor(
    private readonly events: EventsService,
    private readonly purchases: PurchaseService,
  ) {}

  @Get('events')
  async list() {
    const events = await this.events.findSellable();
    return events.map((e) => ({
      id: e.id,
      name: e.name,
      startsAt: e.startsAt,
      priceCents: e.priceCents,
      availableSeats: e.availableSeats,
    }));
  }

  @Post('events/:eventId/purchases')
  @HttpCode(202)
  async purchase(@Param('eventId') eventId: string, @Body() dto: PartnerPurchaseDto) {
    const event = await this.events.findSellableById(eventId);
    if (!event) {
      throw new PartnerApiError(404, 'event_not_available');
    }
    try {
      const ticket = await this.purchases.comprar({
        eventId,
        buyerEmail: dto.buyerEmail,
        cardNumber: dto.cardNumber,
        participantId: null,
        channel: 'PARTNER',
      });
      return { ticketId: ticket.id, code: ticket.code, status: 'pending' };
    } catch (err) {
      if (err instanceof SemVagaError) {
        throw new PartnerApiError(409, 'sold_out');
      }
      if (err instanceof EventoIndisponivelError) {
        throw new PartnerApiError(404, 'event_not_available');
      }
      throw err;
    }
  }

  @Get('tickets/:ticketId')
  async getTicket(@Param('ticketId') ticketId: string) {
    const ticket = await this.purchases.buscarPorId(ticketId);
    if (!ticket) {
      throw new PartnerApiError(404, 'ticket_not_found');
    }
    return {
      ticketId: ticket.id,
      code: ticket.code,
      eventId: ticket.eventId,
      status: ticket.status.toLowerCase(),
      checkedIn: ticket.checkedIn,
    };
  }
}
