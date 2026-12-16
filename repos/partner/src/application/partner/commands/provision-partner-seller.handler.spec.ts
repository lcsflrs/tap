import { TransactionHost } from '@nestjs-cls/transactional';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, jest } from 'bun:test';
import { Id } from '@tap/kernel/domain';
import { randomUUID } from 'node:crypto';
import {
  ProvisionPartnerSellerCommand,
  ProvisionPartnerSellerHandler,
} from './provision-partner-seller.handler';

describe('ProvisionPartnerSellerHandler — P-02', () => {
  beforeEach(() => {
    jest.spyOn(TransactionHost, 'getInstance').mockReturnValue({
      withTransaction: (...args: unknown[]) =>
        (args.at(-1) as () => Promise<unknown>)(),
    } as never);
  });

  afterEach(() => jest.restoreAllMocks());

  function setup() {
    const exists = jest.fn().mockResolvedValue(true);
    const saveConfirmed = jest.fn().mockResolvedValue(undefined);
    const handler = new ProvisionPartnerSellerHandler(
      { exists },
      { saveConfirmed },
    );
    const command = new ProvisionPartnerSellerCommand(
      randomUUID(),
      randomUUID(),
      randomUUID(),
    );
    return { exists, saveConfirmed, handler, command };
  }

  it('R-008/R-091: encaminha as referências confirmadas e retorna o par', async () => {
    const { exists, saveConfirmed, handler, command } = setup();
    expect(await handler.execute(command)).toEqual({
      partnerId: command.partnerId,
      sellerId: command.sellerId,
    });
    expect(exists).toHaveBeenCalledWith(new Id(command.partnerId));
    expect(saveConfirmed).toHaveBeenCalledWith(
      new Id(command.partnerId),
      new Id(command.sellerId),
      new Id(command.confirmationId),
    );
  });

  it('R-008: exige Partner persistido antes de registrar a relação', async () => {
    const { exists, saveConfirmed, handler, command } = setup();
    exists.mockResolvedValue(false);
    await expect(handler.execute(command)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(saveConfirmed).toHaveBeenCalledTimes(0);
  });

  it('exige os três identificadores antes de consultar a persistência', async () => {
    for (const field of ['partnerId', 'sellerId', 'confirmationId'] as const) {
      const { exists, saveConfirmed, handler, command } = setup();
      await expect(
        handler.execute({ ...command, [field]: '' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(exists).toHaveBeenCalledTimes(0);
      expect(saveConfirmed).toHaveBeenCalledTimes(0);
    }
  });

  it('propaga indisponibilidade e deadline na consulta e na escrita', async () => {
    for (const message of ['database unavailable', 'statement timeout']) {
      for (const stage of ['read', 'write']) {
        const { exists, saveConfirmed, handler, command } = setup();
        const error = new Error(message);
        (stage === 'read' ? exists : saveConfirmed).mockRejectedValue(error);
        await expect(handler.execute(command)).rejects.toBe(error);
        if (stage === 'read') expect(saveConfirmed).toHaveBeenCalledTimes(0);
      }
    }
  });
});
