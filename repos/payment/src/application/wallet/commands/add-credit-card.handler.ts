import { Transactional } from '@nestjs-cls/transactional';
import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { SavedCardSnapshot } from 'src/domain/model/saved-card';
import { Wallet } from 'src/domain/model/wallet.aggregate';
import { DefaultPaymentMethod } from 'src/domain/model/default-payment-method.enum';
import { CardTokenizationGateway } from 'src/domain/repositories/card-tokenization.gateway';
import { WalletRepository } from 'src/domain/repositories/wallet.repository';
import { nextCardAuthExpiresAt } from '../card-auth.policy';

export class AddCreditCardCommand implements ICommand {
  constructor(
    public readonly customerId: number,
    public readonly cardToken: string,
    public readonly providerCardId: string,
    public readonly first4Digits: string,
    public readonly last4Digits: string,
    public readonly brand: string,
    public readonly expirationMonth: string,
    public readonly expirationYear: string,
    public readonly holderName: string,
    public readonly provider: string | undefined,
    public readonly buyerEmail: string,
    public readonly buyerName: string,
    public readonly taxpayerId: string,
    public readonly phoneNumber?: string,
  ) {}
}

@CommandHandler(AddCreditCardCommand)
export class AddCreditCardHandler implements ICommandHandler<
  AddCreditCardCommand,
  SavedCardSnapshot
> {
  constructor(
    private readonly wallets: WalletRepository,
    private readonly iopay: CardTokenizationGateway,
  ) {}

  @Transactional()
  async execute(command: AddCreditCardCommand): Promise<SavedCardSnapshot> {
    if (!Number.isInteger(command.customerId) || command.customerId <= 0) {
      throw new BadRequestException('customerId must be a positive integer');
    }
    if (!command.cardToken?.trim()) {
      throw new BadRequestException('cardToken is required');
    }

    let wallet = await this.wallets.findByCustomerId(command.customerId);
    if (!wallet) {
      wallet = Wallet.create(Id.generate(), command.customerId);
    }

    const already = wallet.findCardByToken(command.cardToken);
    if (already) {
      return already.toJSON();
    }

    try {
      if (!wallet.providerCustomerId) {
        const buyer = this.buyerFrom(command);
        const iopayCustomerId = await this.iopay.ensureBuyer(buyer);
        wallet.setProviderCustomerId(iopayCustomerId);
      }

      const associated = await this.iopay.associateToken(
        wallet.providerCustomerId!,
        command.cardToken.trim(),
      );

      const card = wallet.addCard({
        provider: command.provider,
        providerCardId: associated.providerCardId || command.providerCardId,
        cardToken: associated.cardToken || command.cardToken,
        first4Digits: associated.first4Digits || command.first4Digits,
        last4Digits: associated.last4Digits || command.last4Digits,
        brand: associated.brand || command.brand,
        expirationMonth: padMonth(
          associated.expirationMonth || command.expirationMonth,
        ),
        expirationYear: associated.expirationYear || command.expirationYear,
        holderName: associated.holderName || command.holderName,
        authenticationExpiresAt: nextCardAuthExpiresAt(),
      });
      if (!wallet.defaultCardId) {
        wallet.setDefaultMethod(DefaultPaymentMethod.CARD, card.id.toJSON());
      }
      await this.wallets.save(wallet);
      return card.toJSON();
    } catch (err) {
      if (
        err instanceof BadRequestException ||
        err instanceof BadGatewayException ||
        err instanceof ServiceUnavailableException
      ) {
        throw err;
      }
      if (err instanceof Error) throw new BadRequestException(err.message);
      throw err;
    }
  }

  private buyerFrom(command: AddCreditCardCommand): {
    email: string;
    firstName: string;
    lastName?: string;
    taxpayerId: string;
    phoneNumber?: string;
  } {
    const email = command.buyerEmail.trim();
    const taxpayerId = formatTaxpayerId(command.taxpayerId);
    if (!email) {
      throw new BadRequestException('buyer email is required');
    }
    if (!taxpayerId) {
      throw new BadRequestException('taxpayerId is required');
    }
    const { firstName, lastName } = splitName(
      command.buyerName || command.holderName,
    );
    if (!firstName) {
      throw new BadRequestException('buyer name is required');
    }
    return {
      email,
      firstName,
      lastName,
      taxpayerId,
      phoneNumber: command.phoneNumber?.trim() || undefined,
    };
  }
}

function splitName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '' };
  if (parts.length === 1) return { firstName: parts[0] };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function padMonth(raw: string): string {
  const value = raw.trim();
  if (/^\d$/.test(value)) return `0${value}`;
  return value;
}

function formatTaxpayerId(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11) return '';
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}
