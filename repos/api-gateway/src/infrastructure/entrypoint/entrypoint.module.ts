import { Module } from '@nestjs/common';
import { GatewayAuthModule } from '../auth/gateway-auth.module';
import { ClientsModule } from '../clients/clients.module';
import { AuthResolver } from './auth.resolver';
import { EventTimelineResolver } from './event-timeline.resolver';
import { OrderResolver } from './order.resolver';
import { WalletResolver } from './wallet.resolver';

@Module({
  imports: [ClientsModule, GatewayAuthModule],
  providers: [
    EventTimelineResolver,
    OrderResolver,
    AuthResolver,
    WalletResolver,
  ],
})
export class EntrypointModule {}
