import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { OrganizerGuard } from '../auth/role.guard';
import { EventsService } from '../events/events.service';
import { PurchaseService } from '../purchase/purchase.service';
import { CheckinDto } from './dto';

/**
 * F06 — check-in e painel. Ambas as rotas exigem posse do evento (R13), checada via
 * EventsService.assertOwnership (F02) antes de qualquer leitura de ingresso.
 */
@Controller('events/:id')
@UseGuards(AuthGuard, OrganizerGuard)
export class CheckinController {
  constructor(
    private readonly events: EventsService,
    private readonly purchases: PurchaseService,
  ) {}

  @Post('checkin')
  async checkin(@Req() req: Request, @Param('id') eventId: string, @Body() dto: CheckinDto) {
    await this.events.assertOwnership(eventId, req.user!.id);
    const resultado = await this.purchases.checkin(eventId, dto.code);
    return resultado;
  }

  @Get('painel')
  async painel(@Req() req: Request, @Param('id') eventId: string) {
    await this.events.assertOwnership(eventId, req.user!.id);
    return this.purchases.painel(eventId);
  }
}
