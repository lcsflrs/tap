import { Id } from '@tap/kernel/domain';
import { Operation } from '../model/operation.aggregate';
import { OperationName } from '../model/operation-name';

export abstract class OperationRepository {
  abstract save(operation: Operation): Promise<void>;
  abstract update(operation: Operation): Promise<void>;
  abstract findById(id: Id): Promise<Operation | null>;
  abstract existsByPartnerAndName(
    partnerId: Id,
    name: OperationName,
  ): Promise<boolean>;
  abstract findByPartnerId(partnerId: Id): Promise<Operation[]>;
}
