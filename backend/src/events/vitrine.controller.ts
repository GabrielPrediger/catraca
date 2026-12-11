import { Controller, Get } from '@nestjs/common';
import { EventsService } from './events.service';

/** Rota pública, sem autenticação — consumida pela vitrine (F04). */
@Controller('vitrine')
export class VitrineController {
  constructor(private readonly events: EventsService) {}

  @Get('events')
  list() {
    return this.events.findSellable();
  }
}
