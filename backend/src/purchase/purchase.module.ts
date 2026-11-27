import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GatewayModule } from '../gateway/gateway.module';
import { PurchaseService } from './purchase.service';

@Module({
  imports: [AuthModule, GatewayModule],
  providers: [PurchaseService],
  exports: [PurchaseService],
})
export class PurchaseModule {}
