import { Bar } from 'src/domain/model/bar.aggregate';
import { ChargeActivationStatus } from 'src/domain/model/charge-activation-status.enum';
import type { Prisma } from '../../../generated/prisma/client';
import type { ChargeActivationStatus as PrismaChargeActivationStatus } from '../../../generated/prisma/enums';

export type BarPersistenceRow = Prisma.BarGetPayload<Record<string, never>>;

export class BarMapper {
  static toPersistence(bar: Bar): Prisma.BarCreateInput {
    const snapshot = bar.toJSON();
    return {
      id: snapshot.id,
      ownerOperation: { connect: { id: snapshot.ownerOperationId } },
      chargeActivationStatus:
        snapshot.chargeActivationStatus as PrismaChargeActivationStatus,
    };
  }

  static toUpdatePersistence(bar: Bar): Prisma.BarUpdateInput {
    return {
      chargeActivationStatus:
        bar.chargeActivationStatus as PrismaChargeActivationStatus,
    };
  }

  static toDomain(row: BarPersistenceRow): Bar {
    return Bar.fromJSON({
      id: row.id,
      ownerOperationId: row.ownerOperationId,
      chargeActivationStatus:
        row.chargeActivationStatus as ChargeActivationStatus,
    });
  }
}
