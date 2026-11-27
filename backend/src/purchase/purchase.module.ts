import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GatewayModule } from '../gateway/gateway.module';
import { PurchaseService } from './purchase.service';
import { CancellationListener } from './cancellation.listener';

@Module({
  imports: [AuthModule, GatewayModule],
  providers: [PurchaseService, CancellationListener],
  exports: [PurchaseService],
})
export class PurchaseModule {}
