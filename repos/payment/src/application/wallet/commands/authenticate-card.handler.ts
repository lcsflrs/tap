import { Transactional } from '@nestjs-cls/transactional';
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import {
  CARD_AUTH_MAX_ATTEMPTS,
  SavedCardSnapshot,
} from 'src/domain/model/saved-card';
import { WalletRepository } from 'src/domain/repositories/wallet.repository';
import { expectedCardAuthAmountCents } from '../card-auth.policy';

export type AuthenticateCardResult =
  | { status: 'authenticated'; cards: SavedCardSnapshot[] }
  | { status: 'invalid-amount'; remainingAttempts: number }
  | { status: 'blocked' }
  | { status: 'expired' };

export class AuthenticateCardCommand implements ICommand {
  constructor(
    public readonly customerId: number,
    public readonly cardId: string,
    public readonly centsAmount: number,
  ) {}
}

export function rejectFailedAuthentication(
  result: AuthenticateCardResult,
): asserts result is { status: 'authenticated'; cards: SavedCardSnapshot[] } {
  if (result.status === 'authenticated') return;
  if (result.status === 'invalid-amount') {
    throw new BadRequestException(
      `Invalid authentication amount (remainingAttempts: ${result.remainingAttempts})`,
    );
  }
  if (result.status === 'expired') {
    throw new HttpException(
      'Card authentication expired',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
  throw new HttpException(
    'Card authentication is blocked',
    HttpStatus.TOO_MANY_REQUESTS,
  );
}

@CommandHandler(AuthenticateCardCommand)
export class AuthenticateCardHandler implements ICommandHandler<
  AuthenticateCardCommand,
  AuthenticateCardResult
> {
  constructor(private readonly wallets: WalletRepository) {}

  @Transactional()
  async execute(
    command: AuthenticateCardCommand,
  ): Promise<AuthenticateCardResult> {
    const wallet = await this.wallets.findByCustomerId(command.customerId);
    if (!wallet) {
      throw new NotFoundException('wallet not found');
    }

    const card = wallet.findCard(command.cardId);
    if (!card) {
      throw new BadRequestException('card does not belong to this wallet');
    }
    if (card.blocked) {
      return { status: 'blocked' };
    }
    if (card.authenticationWindowClosed()) {
      return { status: 'expired' };
    }

    const expected = expectedCardAuthAmountCents();
    if (expected !== null && command.centsAmount !== expected) {
      const failed = wallet.recordFailedAuthentication(command.cardId);
      await this.wallets.save(wallet);
      // Return (do not throw): @Transactional rolls back on exception.
      if (failed.blocked) {
        return { status: 'blocked' };
      }
      return {
        status: 'invalid-amount',
        remainingAttempts: Math.max(
          0,
          CARD_AUTH_MAX_ATTEMPTS - failed.authenticationAttempts,
        ),
      };
    }

    try {
      wallet.authenticateCard(command.cardId);
      await this.wallets.save(wallet);
      return {
        status: 'authenticated',
        cards: wallet.cards
          .filter((item) => !item.blocked && !item.authenticationWindowClosed())
          .map((item) => item.toJSON()),
      };
    } catch (err) {
      if (
        err instanceof Error &&
        err.message === 'card authentication expired'
      ) {
        return { status: 'expired' };
      }
      if (
        err instanceof Error &&
        err.message === 'card authentication is blocked'
      ) {
        return { status: 'blocked' };
      }
      if (err instanceof Error) throw new BadRequestException(err.message);
      throw err;
    }
  }
}
