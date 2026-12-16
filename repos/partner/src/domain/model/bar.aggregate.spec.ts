import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { BarActivatedForChargingEvent } from '../events/bar-activated-for-charging.event';
import { BAR_ACTIVATED_FOR_CHARGING_ROUTING_KEY } from '../events/routing-keys';
import { Bar, BarSnapshot } from './bar.aggregate';
import { ChargeActivationStatus } from './charge-activation-status.enum';

function bar(): Bar {
  return Bar.create(new Id('bar-1'), new Id('operation-1'));
}

describe('Bar aggregate', () => {
  it('nasce sob uma Operation dona e em estado de ativação inicial', () => {
    const aggregate = bar();

    expect(aggregate.ownerOperationId.toJSON()).toBe('operation-1');
    expect(aggregate.chargeActivationStatus).toBe(
      ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    );
    expect(aggregate.pullDomainEvents()).toEqual([]);
    expect(aggregate.toJSON()).toEqual({
      id: 'bar-1',
      ownerOperationId: 'operation-1',
      chargeActivationStatus: ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    });
  });

  it('exige a identidade da Operation dona', () => {
    expect(() =>
      Bar.create(new Id('bar-1'), undefined as unknown as Id),
    ).toThrow(/ownerOperationId is required/);
  });

  it('preserva o estado inicial sem prova positiva de Seller resolvível', () => {
    const aggregate = bar();

    expect(() => aggregate.activateForCharging(false)).toThrow(
      /requires a resolvable owner Operation seller/,
    );
    expect(aggregate.chargeActivationStatus).toBe(
      ChargeActivationStatus.NOT_ACTIVATED_FOR_CHARGING,
    );
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('ativa com prova positiva e emite fato referenciando o dono', () => {
    const aggregate = bar();
    aggregate.activateForCharging(true);

    const [event] = aggregate.pullDomainEvents();
    expect(aggregate.chargeActivationStatus).toBe(
      ChargeActivationStatus.ACTIVATED_FOR_CHARGING,
    );
    expect(event).toBeInstanceOf(BarActivatedForChargingEvent);
    expect(event.eventType).toBe(BAR_ACTIVATED_FOR_CHARGING_ROUTING_KEY);
    expect(event.eventVersion).toBe(1);
    expect(event.aggregateType).toBe('Bar');
    expect(event.aggregateId).toBe('bar-1');
    expect(event.toPayload()).toEqual({
      barId: 'bar-1',
      ownerOperationId: 'operation-1',
      activatedAt: event.occurredAt.toISOString(),
    });
  });

  it('mantém ativação repetida como no-op sem novo evento', () => {
    const aggregate = bar();
    aggregate.activateForCharging(true);
    aggregate.pullDomainEvents();

    aggregate.activateForCharging(false);

    expect(aggregate.chargeActivationStatus).toBe(
      ChargeActivationStatus.ACTIVATED_FOR_CHARGING,
    );
    expect(aggregate.pullDomainEvents()).toEqual([]);
  });

  it('serializa e reidrata sem emitir eventos ou incorporar Seller', () => {
    const aggregate = bar();
    aggregate.activateForCharging(true);
    aggregate.pullDomainEvents();

    const snapshot = aggregate.toJSON();
    const rehydrated = Bar.fromJSON(snapshot);

    expect(rehydrated.toJSON()).toEqual(snapshot);
    expect(rehydrated.pullDomainEvents()).toEqual([]);
    expect(Object.keys(rehydrated.toJSON())).toEqual([
      'id',
      'ownerOperationId',
      'chargeActivationStatus',
    ]);
  });

  it('mantém o conjunto fechado de estados ao reidratar', () => {
    const snapshot: BarSnapshot = {
      id: 'bar-1',
      ownerOperationId: 'operation-1',
      chargeActivationStatus: 'OPEN' as ChargeActivationStatus,
    };

    expect(() => Bar.fromJSON(snapshot)).toThrow(
      /Unsupported charge activation status/,
    );
  });
});
