import { Id } from '@tap/kernel/domain';
import { Bar } from '../model/bar.aggregate';

export abstract class BarRepository {
  abstract save(bar: Bar): Promise<void>;
  abstract update(bar: Bar): Promise<void>;
  abstract findById(id: Id): Promise<Bar | null>;
  abstract listByOwnerOperationId(ownerOperationId: Id): Promise<Bar[]>;
}
