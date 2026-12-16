import { Id } from '@tap/kernel/domain';

export type ResolvedSeller = {
  sellerId: Id;
};

export abstract class SellerResolutionGateway {
  abstract resolve(sellerId: Id): Promise<ResolvedSeller>;
}
