import { status } from '@grpc/grpc-js';
import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ClientGrpc } from '@nestjs/microservices';
import { DefaultPaymentMethod as ProtoMethod } from '@tap/contracts/payment/v1';
import type { PaymentServiceClient } from '@tap/contracts/payment/v1';
import { firstValueFrom, timeout } from 'rxjs';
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
import {
  mapCardFromProto,
  mapMethodFromProto,
  mapMethodToProto,
} from './payment.grpc.mapper';

const RPC_TIMEOUT_MS = 10_000;

@Injectable()
export class PaymentClient implements OnModuleInit {
  private readonly logger = new Logger(PaymentClient.name);
  private paymentService!: PaymentServiceClient;

  constructor(@Inject('PAYMENT_GRPC') private readonly client: ClientGrpc) {}

  onModuleInit(): void {
    this.paymentService =
      this.client.getService<PaymentServiceClient>('PaymentService');
  }

  async addCreditCard(
    customerId: number,
    input: AddCreditCardInput & { buyerEmail: string; buyerName: string },
  ): Promise<CreditCardModel> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .addCreditCard({
            customerId,
            cardToken: input.cardToken,
            providerCardId: input.providerCardId,
            first4Digits: input.first4Digits ?? '',
            last4Digits: input.last4Digits,
            cardBrand: input.cardBrand,
            expirationMonth: input.expirationMonth,
            expirationYear: input.expirationYear,
            holderName: input.holderName,
            provider: input.provider ?? 'iopay',
            buyerEmail: input.buyerEmail,
            buyerName: input.buyerName,
            taxpayerId: input.taxpayerId,
            phoneNumber: input.phoneNumber ?? '',
          })
          .pipe(timeout(20_000)),
      );
      if (!response.card) {
        throw new InternalServerErrorException('payment response missing card');
      }
      return mapCardFromProto(response.card);
    } catch (err) {
      throw this.translate(err, 'addCreditCard');
    }
  }

  async listCreditCards(customerId: number): Promise<CreditCardsPayload> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .listCreditCards({ customerId })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return {
        creditCards: (response.creditCards ?? []).map(mapCardFromProto),
        defaultCardId: response.defaultCardId ?? null,
      };
    } catch (err) {
      throw this.translate(err, 'listCreditCards');
    }
  }

  async getDefaultCreditCard(
    customerId: number,
  ): Promise<CreditCardModel | null> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .getDefaultCreditCard({ customerId })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return response.card ? mapCardFromProto(response.card) : null;
    } catch (err) {
      throw this.translate(err, 'getDefaultCreditCard');
    }
  }

  async setDefaultPaymentMethod(
    customerId: number,
    input: SetDefaultPaymentMethodInput,
  ): Promise<SetDefaultPaymentMethodPayload> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .setDefaultPaymentMethod({
            customerId,
            paymentMethod: mapMethodToProto(input.paymentMethod),
            cardId: input.cardId ?? undefined,
          })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      const paymentMethod = mapMethodFromProto(response.paymentMethod);
      if (!paymentMethod) {
        throw new InternalServerErrorException(
          'payment response missing paymentMethod',
        );
      }
      return {
        paymentMethod,
        defaultCardId: response.defaultCardId ?? null,
      };
    } catch (err) {
      throw this.translate(err, 'setDefaultPaymentMethod');
    }
  }

  async getWalletInfo(customerId: number): Promise<WalletInfoModel> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .getWalletInfo({ customerId })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return {
        balanceInCents: response.balanceInCents ?? 0,
        defaultPaymentMethod: mapMethodFromProto(
          response.defaultPaymentMethod ??
            ProtoMethod.DEFAULT_PAYMENT_METHOD_UNSPECIFIED,
        ),
      };
    } catch (err) {
      throw this.translate(err, 'getWalletInfo');
    }
  }

  async getCardTokenizationSession(
    customerId: number,
  ): Promise<CardTokenizationSessionModel> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .getCardTokenizationSession({ customerId })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      if (!response.accessToken || !response.tokenizeUrl) {
        throw new InternalServerErrorException(
          'payment response missing tokenization session',
        );
      }
      return {
        accessToken: response.accessToken,
        expiresInSeconds: response.expiresInSeconds ?? 0,
        tokenizeUrl: response.tokenizeUrl,
      };
    } catch (err) {
      throw this.translate(err, 'getCardTokenizationSession');
    }
  }

  async authenticateCard(
    customerId: number,
    input: AuthenticateCardInput,
  ): Promise<CreditCardModel[]> {
    try {
      const response = await firstValueFrom(
        this.paymentService
          .authenticateCard({
            customerId,
            cardId: input.cardId,
            centsAmount: input.centsAmount,
          })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return (response.creditCards ?? []).map(mapCardFromProto);
    } catch (err) {
      throw this.translate(err, 'authenticateCard');
    }
  }

  private translate(err: unknown, op: string): Error {
    if (err instanceof InternalServerErrorException) return err;
    const grpcError = this.asGrpcError(err);
    if (grpcError) {
      const { code, message } = grpcError;
      this.logger.warn(
        `payment.${op} → upstream gRPC error [${code}]: ${message}`,
      );

      if (code === status.UNAVAILABLE) {
        return new ServiceUnavailableException(
          message || 'payment service unavailable',
        );
      }
      if (code === status.DEADLINE_EXCEEDED) {
        return new GatewayTimeoutException('payment service timed out');
      }
      if (code === status.INVALID_ARGUMENT) {
        return new BadRequestException(message);
      }
      if (code === status.NOT_FOUND) {
        return new NotFoundException(message);
      }
      if (code === status.FAILED_PRECONDITION) {
        return new BadGatewayException(message);
      }
      if (code === status.RESOURCE_EXHAUSTED) {
        return new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
      }
      return new InternalServerErrorException(
        `payment.${op} failed unexpectedly`,
      );
    }

    if (err instanceof Error) {
      this.logger.error(
        `payment.${op} → unexpected error: ${err.message}`,
        err.stack,
      );
    } else {
      this.logger.error(`payment.${op} → unknown throwable: ${String(err)}`);
    }
    return new InternalServerErrorException(
      `payment.${op} failed unexpectedly`,
    );
  }

  private asGrpcError(err: unknown): { code: status; message: string } | null {
    if (typeof err !== 'object' || err === null) {
      return null;
    }
    const candidate = err as {
      code?: number;
      message?: string;
      details?: string;
    };
    if (typeof candidate.code !== 'number') {
      return null;
    }
    const message =
      candidate.message ?? candidate.details ?? 'Unknown gRPC error';
    return { code: candidate.code, message };
  }
}
