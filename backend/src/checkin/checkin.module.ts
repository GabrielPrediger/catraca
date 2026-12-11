import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EventsModule } from '../events/events.module';
import { PurchaseModule } from '../purchase/purchase.module';
import { CheckinController } from './checkin.controller';

@Module({
  imports: [AuthModule, EventsModule, PurchaseModule],
  controllers: [CheckinController],
})
export class CheckinModule {}
