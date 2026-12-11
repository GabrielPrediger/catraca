import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { PurchaseModule } from '../purchase/purchase.module';
import { PartnerController } from './partner.controller';

@Module({
  imports: [EventsModule, PurchaseModule],
  controllers: [PartnerController],
})
export class PartnerModule {}
