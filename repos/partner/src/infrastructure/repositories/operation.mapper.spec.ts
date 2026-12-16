import { describe, expect, it } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { OperationKind } from 'src/domain/model/operation-kind.enum';
import { Operation } from 'src/domain/model/operation.aggregate';
import { OperationName } from 'src/domain/model/operation-name';
import { OperationMapper } from './operation.mapper';

const persistedRow = {
  id: 'operation-1',
  partnerId: 'partner-1',
  name: '  Operação Central  ',
  kind: OperationKind.ESTABLISHMENT,
  sellerId: null,
  createdAt: new Date('2026-09-02T01:00:00.000Z'),
  updatedAt: new Date('2026-09-02T01:00:00.000Z'),
};

describe('OperationMapper', () => {
  it('mapeia ownership, nome exato, kind e Seller opcional', () => {
    const operation = Operation.createEstablishment(
      new Id('operation-1'),
      new Id('partner-1'),
      OperationName.create('  Operação Central  '),
    );

    expect(OperationMapper.toPersistence(operation)).toEqual({
      id: 'operation-1',
      partner: { connect: { id: 'partner-1' } },
      name: '  Operação Central  ',
      kind: OperationKind.ESTABLISHMENT,
      sellerId: null,
    });
  });

  it('reidrata o root sem evento cadastral nem roster persistido nesta etapa', () => {
    const operation = OperationMapper.toDomain(persistedRow);

    expect(operation.toJSON()).toEqual({
      id: 'operation-1',
      partnerId: 'partner-1',
      name: '  Operação Central  ',
      kind: OperationKind.ESTABLISHMENT,
      sellerId: null,
      workers: [],
    });
    expect(operation.pullDomainEvents()).toEqual([]);
  });

  it('mapeia a referência de Seller no update para o passo correspondente', () => {
    const operation = Operation.createEstablishment(
      new Id('operation-1'),
      new Id('partner-1'),
      OperationName.create('Operação'),
    );
    operation.selectInitialSeller(new Id('seller-1'));

    expect(OperationMapper.toUpdatePersistence(operation)).toEqual({
      sellerId: 'seller-1',
    });
  });
});
