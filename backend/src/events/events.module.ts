import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { VitrineController } from './vitrine.controller';

@Module({
  imports: [AuthModule],
  providers: [EventsService],
  controllers: [EventsController, VitrineController],
  exports: [EventsService],
})
export class EventsModule {}
