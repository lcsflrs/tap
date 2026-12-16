import { Id } from '@tap/kernel/domain';

export abstract class PartnerSellerDirectory {
  abstract contains(partnerId: Id, sellerId: Id): Promise<boolean>;
}
