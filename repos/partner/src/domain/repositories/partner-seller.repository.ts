import { Id } from '@tap/kernel/domain';

export abstract class PartnerSellerRepository {
  /** Recebe evidência do onboarding; o par identifica a relação idempotente. */
  abstract saveConfirmed(
    partnerId: Id,
    sellerId: Id,
    confirmationId: Id,
  ): Promise<void>;
}
