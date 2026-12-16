import { BadRequestException, Controller, UseFilters } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { GrpcMethod } from '@nestjs/microservices';
import type {
  AddCreditCardRequest,
  AddCreditCardResponse,
  AuthenticateCardRequest,
  AuthenticateCardResponse,
  CardTokenizationSessionResponse,
  CustomerIdRequest,
  GetDefaultCreditCardResponse,
  GetWalletInfoResponse,
  ListCreditCardsResponse,
  SetDefaultPaymentMethodRequest,
  SetDefaultPaymentMethodResponse,
} from '@tap/contracts/payment/v1';
import { AddCreditCardCommand } from 'src/application/wallet/commands/add-credit-card.handler';
import {
  AuthenticateCardCommand,
  rejectFailedAuthentication,
} from 'src/application/wallet/commands/authenticate-card.handler';
import { SetDefaultPaymentMethodCommand } from 'src/application/wallet/commands/set-default-payment-method.handler';
import { GetCardTokenizationSessionQuery } from 'src/application/wallet/queries/get-card-tokenization-session.handler';
import { WalletRepository } from 'src/domain/repositories/wallet.repository';
import { GrpcExceptionFilter } from '../filters/grpc-exception.filter';
import {
  mapCardToProto,
  mapMethodFromProto,
  mapMethodToProto,
  mapWalletCardsToProto,
} from './wallet.grpc.mapper';

@Controller()
@UseFilters(GrpcExceptionFilter)
export class WalletGrpcController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly wallets: WalletRepository,
  ) {}

  @GrpcMethod('PaymentService', 'AddCreditCard')
  async addCreditCard(
    request: AddCreditCardRequest,
  ): Promise<AddCreditCardResponse> {
    const card = await this.commandBus.execute(
      new AddCreditCardCommand(
        request.customerId,
        request.cardToken,
        request.providerCardId,
        request.first4Digits,
        request.last4Digits,
        request.cardBrand,
        request.expirationMonth,
        request.expirationYear,
        request.holderName,
        request.provider || 'iopay',
        request.buyerEmail,
        request.buyerName,
        request.taxpayerId,
        request.phoneNumber,
      ),
    );
    return { card: mapCardToProto(card) };
  }

  @GrpcMethod('PaymentService', 'ListCreditCards')
  async listCreditCards(
    request: CustomerIdRequest,
  ): Promise<ListCreditCardsResponse> {
    const wallet = await this.wallets.findByCustomerId(request.customerId);
    return {
      creditCards: mapWalletCardsToProto(wallet),
      defaultCardId: wallet?.defaultCardId ?? undefined,
    };
  }

  @GrpcMethod('PaymentService', 'GetDefaultCreditCard')
  async getDefaultCreditCard(
    request: CustomerIdRequest,
  ): Promise<GetDefaultCreditCardResponse> {
    const wallet = await this.wallets.findByCustomerId(request.customerId);
    const card = wallet?.defaultCard?.toJSON();
    return { card: card ? mapCardToProto(card) : undefined };
  }

  @GrpcMethod('PaymentService', 'SetDefaultPaymentMethod')
  async setDefaultPaymentMethod(
    request: SetDefaultPaymentMethodRequest,
  ): Promise<SetDefaultPaymentMethodResponse> {
    const method = mapMethodFromProto(request.paymentMethod);
    if (!method) {
      throw new BadRequestException('paymentMethod is required');
    }
    const result = await this.commandBus.execute(
      new SetDefaultPaymentMethodCommand(
        request.customerId,
        method,
        request.cardId,
      ),
    );
    return {
      paymentMethod: mapMethodToProto(result.paymentMethod),
      defaultCardId: result.defaultCardId ?? undefined,
    };
  }

  @GrpcMethod('PaymentService', 'GetWalletInfo')
  async getWalletInfo(
    request: CustomerIdRequest,
  ): Promise<GetWalletInfoResponse> {
    const wallet = await this.wallets.findByCustomerId(request.customerId);
    return {
      balanceInCents: 0,
      defaultPaymentMethod: mapMethodToProto(
        wallet?.defaultPaymentMethod ?? null,
      ),
    };
  }

  @GrpcMethod('PaymentService', 'AuthenticateCard')
  async authenticateCard(
    request: AuthenticateCardRequest,
  ): Promise<AuthenticateCardResponse> {
    const result = await this.commandBus.execute(
      new AuthenticateCardCommand(
        request.customerId,
        request.cardId,
        request.centsAmount,
      ),
    );
    rejectFailedAuthentication(result);
    return { creditCards: result.cards.map(mapCardToProto) };
  }

  @GrpcMethod('PaymentService', 'GetCardTokenizationSession')
  async getCardTokenizationSession(
    request: CustomerIdRequest,
  ): Promise<CardTokenizationSessionResponse> {
    return this.queryBus.execute(
      new GetCardTokenizationSessionQuery(request.customerId),
    );
  }
}
