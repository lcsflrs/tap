import { Transactional } from '@nestjs-cls/transactional';
import { BadRequestException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { DefaultPaymentMethod } from 'src/domain/model/default-payment-method.enum';
import { Wallet } from 'src/domain/model/wallet.aggregate';
import { WalletRepository } from 'src/domain/repositories/wallet.repository';

export type SetDefaultPaymentMethodResult = {
  paymentMethod: DefaultPaymentMethod;
  defaultCardId: string | null;
};

export class SetDefaultPaymentMethodCommand implements ICommand {
  constructor(
    public readonly customerId: number,
    public readonly paymentMethod: DefaultPaymentMethod,
    public readonly cardId?: string | null,
  ) {}
}

@CommandHandler(SetDefaultPaymentMethodCommand)
export class SetDefaultPaymentMethodHandler implements ICommandHandler<
  SetDefaultPaymentMethodCommand,
  SetDefaultPaymentMethodResult
> {
  constructor(private readonly wallets: WalletRepository) {}

  @Transactional()
  async execute(
    command: SetDefaultPaymentMethodCommand,
  ): Promise<SetDefaultPaymentMethodResult> {
    let wallet = await this.wallets.findByCustomerId(command.customerId);
    if (!wallet) {
      wallet = Wallet.create(Id.generate(), command.customerId);
    }

    try {
      wallet.setDefaultMethod(command.paymentMethod, command.cardId);
      await this.wallets.save(wallet);
      return {
        paymentMethod: wallet.defaultPaymentMethod!,
        defaultCardId: wallet.defaultCardId,
      };
    } catch (err) {
      if (err instanceof Error) throw new BadRequestException(err.message);
      throw err;
    }
  }
}
