import { Transactional } from '@nestjs-cls/transactional';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { createHash } from 'node:crypto';
import { newCorrelationId } from '@tap/kernel/application';
import { OrderRepository } from 'src/domain/repositories/order.repository';
import { OrderStatus } from 'src/domain/model/order-status.enum';
import { DomainEventPublisher } from '@tap/kernel/application';
import { CreateOrderInput } from '../dto/create-order.input';
import { buildOrderFromCreateInput } from '../factories/create-order.factory';

const PRODUCER = 'order-service';
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const PRISMA_UNIQUE_VIOLATION = 'P2002';

export interface CreatedOrderResult {
  id: string;
  status: OrderStatus;
  totalInCents: number;
  correlationId: string;
}

export class CreateOrderCommand implements ICommand {
  constructor(public readonly payload: CreateOrderInput) {}
}

/**
 * Cria o pedido e publica `order.created`.
 *
 * Idempotência: com `idempotencyKey`, repetir a chamada (toque duplo, retry de
 * rede do POS) devolve o pedido já criado, com o mesmo `correlationId`, em vez
 * de criar outro. A mesma chave com outro carrinho é rejeitada com 409.
 */
@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<
  CreateOrderCommand,
  CreatedOrderResult
> {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  async execute(command: CreateOrderCommand): Promise<CreatedOrderResult> {
    const input = command.payload;
    const idempotencyKey = normalizeIdempotencyKey(input.idempotencyKey);
    if (!idempotencyKey) {
      return this.create(input, undefined, undefined);
    }

    const requestHash = hashCreateOrderRequest(input);
    const customerId = String(input.customerId);

    const replay = await this.findReplay(
      customerId,
      idempotencyKey,
      requestHash,
    );
    if (replay) return replay;

    try {
      return await this.create(input, idempotencyKey, requestHash);
    } catch (err) {
      // Corrida: outra requisição com a mesma chave gravou primeiro. A nossa
      // transação já foi desfeita; devolvemos o pedido vencedor.
      if (isUniqueViolation(err)) {
        const winner = await this.findReplay(
          customerId,
          idempotencyKey,
          requestHash,
        );
        if (winner) return winner;
      }
      throw err;
    }
  }

  @Transactional()
  private async create(
    input: CreateOrderInput,
    idempotencyKey: string | undefined,
    requestHash: string | undefined,
  ): Promise<CreatedOrderResult> {
    const order = buildOrderFromCreateInput(input);
    const correlationId = newCorrelationId();
    await this.orderRepository.save(order, {
      correlationId,
      idempotencyKey,
      requestHash,
    });

    await this.domainEventPublisher.publishFrom(order, {
      producer: PRODUCER,
      correlationId,
    });

    const snapshot = order.toJSON();
    return {
      id: snapshot.id,
      status: snapshot.status as OrderStatus,
      totalInCents: snapshot.totalInCents,
      correlationId,
    };
  }

  private async findReplay(
    customerId: string,
    idempotencyKey: string,
    requestHash: string,
  ): Promise<CreatedOrderResult | null> {
    const existing = await this.orderRepository.findByIdempotencyKey(
      customerId,
      idempotencyKey,
    );
    if (!existing) return null;
    if (existing.requestHash !== requestHash) {
      throw new ConflictException(
        'idempotencyKey already used for a different order',
      );
    }
    const snapshot = existing.order.toJSON();
    return {
      id: snapshot.id,
      status: snapshot.status as OrderStatus,
      totalInCents: snapshot.totalInCents,
      correlationId: existing.correlationId ?? '',
    };
  }
}

function normalizeIdempotencyKey(
  raw: string | null | undefined,
): string | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (!IDEMPOTENCY_KEY_PATTERN.test(raw)) {
    throw new BadRequestException(
      'idempotencyKey must be 8-128 chars of letters, digits, "_" or "-"',
    );
  }
  return raw;
}

/** Hash estável do conteúdo que define o pedido (sem a própria chave). */
export function hashCreateOrderRequest(input: CreateOrderInput): string {
  const canonical = JSON.stringify({
    customerId: input.customerId,
    shopId: input.shopId,
    installments: input.installments,
    items: (input.items ?? []).map((item) => [
      item.shopProduct?.id ?? '',
      item.quantity,
      item.productPriceInCents,
    ]),
  });
  return createHash('sha256').update(canonical).digest('hex');
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === PRISMA_UNIQUE_VIOLATION
  );
}
