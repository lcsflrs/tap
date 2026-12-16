import { Wallet } from '../model/wallet.aggregate';

export abstract class WalletRepository {
  abstract save(wallet: Wallet): Promise<void>;
  abstract findByCustomerId(customerId: number): Promise<Wallet | null>;
}
