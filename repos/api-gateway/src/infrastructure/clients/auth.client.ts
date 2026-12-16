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
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ClientGrpc } from '@nestjs/microservices';
import type { AuthServiceClient } from '@tap/contracts/auth/v1';
import { AuthUserStatus as ProtoStatus } from '@tap/contracts/auth/v1';
import { firstValueFrom, timeout } from 'rxjs';
import {
  AuthUserStatusGql,
  RequestEmailOtpPayload,
  SignInPayload,
} from '../../application/auth/dto/auth.models';

const RPC_TIMEOUT_MS = 10_000;

@Injectable()
export class AuthClient implements OnModuleInit {
  private readonly logger = new Logger(AuthClient.name);
  private authService!: AuthServiceClient;

  constructor(@Inject('AUTH_GRPC') private readonly client: ClientGrpc) {}

  onModuleInit(): void {
    this.authService = this.client.getService<AuthServiceClient>('AuthService');
  }

  async requestEmailOtp(
    email: string,
    fullName: string,
  ): Promise<RequestEmailOtpPayload> {
    try {
      const response = await firstValueFrom(
        this.authService
          .requestEmailOtp({ email, fullName })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return {
        ok: response.ok,
        expiresInSeconds: response.expiresInSeconds,
      };
    } catch (err) {
      throw this.translate(err, 'requestEmailOtp');
    }
  }

  async verifyEmailOtp(email: string, code: string): Promise<SignInPayload> {
    try {
      const response = await firstValueFrom(
        this.authService
          .verifyEmailOtp({ email, code })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return this.mapSignIn(response);
    } catch (err) {
      throw this.translate(err, 'verifyEmailOtp');
    }
  }

  async signInGoogle(accessToken: string): Promise<SignInPayload> {
    try {
      const response = await firstValueFrom(
        this.authService
          .signInGoogle({ accessToken })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      return this.mapSignIn(response);
    } catch (err) {
      throw this.translate(err, 'signInGoogle');
    }
  }

  private mapSignIn(response: {
    token: string;
    user?: {
      id: number;
      name: string;
      email: string;
      image?: string;
    };
    status: ProtoStatus;
    pendent: string[];
    hasCreditCard: boolean;
  }): SignInPayload {
    if (!response.user) {
      throw new InternalServerErrorException('auth response missing user');
    }
    return {
      token: response.token,
      user: {
        id: response.user.id,
        name: response.user.name,
        email: response.user.email,
        image: response.user.image ?? null,
      },
      status:
        response.status === ProtoStatus.READY
          ? AuthUserStatusGql.READY
          : AuthUserStatusGql.PENDENT,
      pendent: response.pendent ?? [],
      hasCreditCard: response.hasCreditCard,
    };
  }

  private translate(err: unknown, op: string): Error {
    const grpcError = this.asGrpcError(err);
    if (grpcError) {
      const { code, message } = grpcError;
      this.logger.warn(
        `auth.${op} → upstream gRPC error [${code}]: ${message}`,
      );

      if (code === status.UNAVAILABLE) {
        return new ServiceUnavailableException('auth service unavailable');
      }
      if (code === status.DEADLINE_EXCEEDED) {
        return new GatewayTimeoutException('auth service timed out');
      }
      if (code === status.INVALID_ARGUMENT || code === status.NOT_FOUND) {
        return new BadRequestException(message);
      }
      if (code === status.RESOURCE_EXHAUSTED) {
        return new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
      }
      if (code === status.FAILED_PRECONDITION) {
        return new BadGatewayException(message);
      }
      return new InternalServerErrorException(`auth.${op} failed unexpectedly`);
    }

    if (err instanceof Error) {
      this.logger.error(
        `auth.${op} → unexpected error: ${err.message}`,
        err.stack,
      );
    } else {
      this.logger.error(`auth.${op} → unknown throwable: ${String(err)}`);
    }
    return new InternalServerErrorException(`auth.${op} failed unexpectedly`);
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
