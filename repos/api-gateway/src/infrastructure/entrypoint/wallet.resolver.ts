import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import {
  AddCreditCardInput,
  AuthenticateCardInput,
  CardTokenizationSessionModel,
  CreditCardModel,
  CreditCardsPayload,
  SetDefaultPaymentMethodInput,
  SetDefaultPaymentMethodPayload,
  WalletInfoModel,
} from '../../application/wallet/dto/wallet.models';
import { CurrentAuthUser } from '../auth/current-auth-user.decorator';
import { CurrentCustomerId } from '../auth/current-customer-id.decorator';
import { GqlAuthGuard } from '../auth/gql-auth.guard';
import { PaymentClient } from '../clients/payment.client';

@Resolver()
@UseGuards(GqlAuthGuard)
export class WalletResolver {
  constructor(private readonly paymentClient: PaymentClient) {}

  @Mutation(() => CreditCardModel, {
    description: 'Cadastra cartão já tokenizado (delega ao payment)',
  })
  addCreditCard(
    @CurrentAuthUser()
    user: { customerId: number; email: string; name: string },
    @Args('input') input: AddCreditCardInput,
  ): Promise<CreditCardModel> {
    return this.paymentClient.addCreditCard(user.customerId, {
      ...input,
      buyerEmail: user.email,
      buyerName: user.name,
    });
  }

  @Query(() => CreditCardsPayload, {
    description: 'Lista cartões salvos do cliente autenticado',
  })
  creditCards(
    @CurrentCustomerId() customerId: number,
  ): Promise<CreditCardsPayload> {
    return this.paymentClient.listCreditCards(customerId);
  }

  @Query(() => CreditCardModel, {
    nullable: true,
    description: 'Cartão padrão do cliente, se houver',
  })
  defaultCreditCard(
    @CurrentCustomerId() customerId: number,
  ): Promise<CreditCardModel | null> {
    return this.paymentClient.getDefaultCreditCard(customerId);
  }

  @Mutation(() => SetDefaultPaymentMethodPayload, {
    description: 'Define método de pagamento padrão (cartão ou saldo)',
  })
  setDefaultPaymentMethod(
    @CurrentCustomerId() customerId: number,
    @Args('input') input: SetDefaultPaymentMethodInput,
  ): Promise<SetDefaultPaymentMethodPayload> {
    return this.paymentClient.setDefaultPaymentMethod(customerId, input);
  }

  @Query(() => WalletInfoModel, {
    description: 'Saldo (v1 = 0) e preferência de pagamento',
  })
  walletInfo(
    @CurrentCustomerId() customerId: number,
  ): Promise<WalletInfoModel> {
    return this.paymentClient.getWalletInfo(customerId);
  }

  @Query(() => CardTokenizationSessionModel, {
    description:
      'Special-token IOPay do seller para o browser tokenizar o cartão',
  })
  cardTokenizationSession(
    @CurrentCustomerId() customerId: number,
  ): Promise<CardTokenizationSessionModel> {
    return this.paymentClient.getCardTokenizationSession(customerId);
  }

  @Mutation(() => [CreditCardModel], {
    description: 'Marca o cartão como autenticado (stub no v1)',
  })
  authenticateCard(
    @CurrentCustomerId() customerId: number,
    @Args('input') input: AuthenticateCardInput,
  ): Promise<CreditCardModel[]> {
    return this.paymentClient.authenticateCard(customerId, input);
  }
}
