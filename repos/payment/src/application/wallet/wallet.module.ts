import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { InfrastructureModule } from 'src/infrastructure/infrastructure.module';
import { AddCreditCardHandler } from './commands/add-credit-card.handler';
import { AuthenticateCardHandler } from './commands/authenticate-card.handler';
import { SetDefaultPaymentMethodHandler } from './commands/set-default-payment-method.handler';
import { GetCardTokenizationSessionHandler } from './queries/get-card-tokenization-session.handler';

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    AddCreditCardHandler,
    SetDefaultPaymentMethodHandler,
    AuthenticateCardHandler,
    GetCardTokenizationSessionHandler,
  ],
})
export class WalletModule {}
