import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { OrganizerGuard } from '../auth/role.guard';
import { EventsService } from './events.service';
import { CreateEventDto, UpdateEventDto } from './dto';

@Controller('events')
@UseGuards(AuthGuard, OrganizerGuard)
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  create(@Req() req: Request, @Body() dto: CreateEventDto) {
    return this.events.create(req.user!.id, dto);
  }

  @Get()
  list(@Req() req: Request) {
    return this.events.listOwned(req.user!.id);
  }

  @Get(':id')
  get(@Req() req: Request, @Param('id') id: string) {
    return this.events.get(id, req.user!.id);
  }

  @Patch(':id')
  update(@Req() req: Request, @Param('id') id: string, @Body() dto: UpdateEventDto) {
    return this.events.update(id, req.user!.id, dto);
  }

  @Post(':id/publish')
  publish(@Req() req: Request, @Param('id') id: string) {
    return this.events.publish(id, req.user!.id);
  }

  @Post(':id/cancel')
  cancel(@Req() req: Request, @Param('id') id: string) {
    return this.events.cancel(id, req.user!.id);
  }
}
