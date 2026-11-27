import {
  Body,
  Controller,
  ConflictException,
  Get,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { ParticipantGuard } from '../auth/role.guard';
import { PurchaseService } from './purchase.service';
import { ComprarWebDto } from './dto';
import { EventoIndisponivelError, SemVagaError } from './errors';

/**
 * F04 — rota fina: toda a regra de negócio é de PurchaseService (F03). Compra pela vitrine usa o
 * MESMO motor que a API de parceiros (F05), só muda `channel` e `participantId`.
 */
@Controller('me')
@UseGuards(AuthGuard, ParticipantGuard)
export class MePurchasesController {
  constructor(private readonly purchases: PurchaseService) {}

  @Post('purchases')
  async comprar(@Req() req: Request, @Body() dto: ComprarWebDto) {
    try {
      const ticket = await this.purchases.comprar({
        eventId: dto.eventId,
        buyerEmail: req.user!.email,
        cardNumber: dto.cardNumber,
        participantId: req.user!.id,
        channel: 'WEB',
      });
      return { ticketId: ticket.id, code: ticket.code, status: 'pending' };
    } catch (err) {
      if (err instanceof SemVagaError) {
        throw new ConflictException('Ingressos esgotados');
      }
      if (err instanceof EventoIndisponivelError) {
        throw new NotFoundException('Evento não disponível para compra');
      }
      throw err;
    }
  }

  @Get('tickets')
  async meusIngressos(@Req() req: Request) {
    const tickets = await this.purchases.listarPorParticipante(req.user!.id);
    return tickets.map((t) => ({
      ticketId: t.id,
      code: t.code,
      status: t.status,
      checkedIn: t.checkedIn,
      event: { id: t.event.id, name: t.event.name, startsAt: t.event.startsAt },
    }));
  }
}
