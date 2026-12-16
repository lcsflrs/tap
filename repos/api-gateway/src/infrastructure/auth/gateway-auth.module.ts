import { Module } from '@nestjs/common';
import { GatewayJwtService } from './gateway-jwt.service';
import { GqlAuthGuard } from './gql-auth.guard';

@Module({
  providers: [GatewayJwtService, GqlAuthGuard],
  exports: [GatewayJwtService, GqlAuthGuard],
})
export class GatewayAuthModule {}
