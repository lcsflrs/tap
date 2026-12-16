import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { Bar } from 'src/domain/model/bar.aggregate';
import { ChargeActivationStatus } from 'src/domain/model/charge-activation-status.enum';
import { BarMapper } from './bar.mapper';

const persistedRow = {
  id: 'bar-1',
  ownerOperationId: 'operation-1',
  chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
  createdAt: new Date('2026-09-02T01:00:00.000Z'),
  updatedAt: new Date('2026-09-02T01:00:00.000Z'),
};

describe('BarMapper', () => {
  it('mapeia o owner e o estado de ativação inicial', () => {
    const bar = Bar.create(new Id('bar-1'), new Id('operation-1'));

    expect(BarMapper.toPersistence(bar)).toEqual({
      id: 'bar-1',
      ownerOperation: { connect: { id: 'operation-1' } },
      chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    });
  });

  it('reidrata o root sem evento cadastral', () => {
    const bar = BarMapper.toDomain(persistedRow);

    expect(bar.toJSON()).toEqual({
      id: 'bar-1',
      ownerOperationId: 'operation-1',
      chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    });
    expect(bar.pullDomainEvents()).toEqual([]);
  });

  it('mapeia somente o estado próprio no update', () => {
    const bar = Bar.create(new Id('bar-1'), new Id('operation-1'));
    bar.activateForCharging(true);

    expect(BarMapper.toUpdatePersistence(bar)).toEqual({
      chargeActivationStatus: ChargeActivationStatus.ACTIVATED_FOR_CHARGING,
    });
  });
});
