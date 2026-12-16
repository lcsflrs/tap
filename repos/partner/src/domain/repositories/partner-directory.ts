import { Id } from '@tap/kernel/domain';

export abstract class PartnerDirectory {
  abstract exists(partnerId: Id): Promise<boolean>;
}
