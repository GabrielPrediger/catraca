import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { DatabaseModule } from './db/database.module';
import { AuthModule } from './auth/auth.module';
import { EventsModule } from './events/events.module';
import { CheckinModule } from './checkin/checkin.module';
import { GatewayModule } from './gateway/gateway.module';
import { PurchaseModule } from './purchase/purchase.module';
import { PartnerModule } from './partner/partner.module';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    DatabaseModule,
    AuthModule,
    EventsModule,
    CheckinModule,
    GatewayModule,
    PurchaseModule,
    PartnerModule,
  ],
})
export class AppModule {}
