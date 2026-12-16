import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { ProcessedInboundEventRepository } from '@tap/kernel/domain';
import { InventoryReservationItem } from 'src/domain/model/inventory-reservation-item.entity';
import { InventoryReservation } from 'src/domain/model/inventory-reservation.aggregate';
import { InventoryReservationRepository } from 'src/domain/repositories/inventory-reservation.repository';
import { DomainEventPublisher } from '@tap/kernel/application';

const PRODUCER = 'inventory-service';

export type ReserveInventoryItem = {
  productId: string;
  productName: string;
  quantity: number;
};

export interface ReserveInventoryResult {
  reservationId: string;
  status: string;
  correlationId: string;
}

/**
 * Comando emitido pelo consumer de `order.inventory-reservation-requested`.
 * Reserva itens e emite `inventory.reserved` ou `inventory.failed` via outbox.
 */
export class ReserveInventoryCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly items: ReserveInventoryItem[],
    public readonly correlationId: string,
    public readonly causationId?: string,
    public readonly inboundEventId?: string,
  ) {}
}

@CommandHandler(ReserveInventoryCommand)
export class ReserveInventoryHandler implements ICommandHandler<
  ReserveInventoryCommand,
  ReserveInventoryResult
> {
  constructor(
    private readonly reservationRepository: InventoryReservationRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
    private readonly processedInbound: ProcessedInboundEventRepository,
  ) {}

  @Transactional()
  async execute(
    command: ReserveInventoryCommand,
  ): Promise<ReserveInventoryResult> {
    if (command.inboundEventId) {
      const isNew = await this.processedInbound.tryMarkProcessed(
        command.inboundEventId,
        ORDER_INVENTORY_RESERVATION_REQUESTED_ROUTING_KEY,
      );
      if (!isNew) {
        const existing = await this.reservationRepository.findByOrderId(
          new Id(command.orderId),
        );
        return {
          reservationId: existing?.id.toJSON() ?? '',
          status: existing?.status ?? 'RESERVED',
          correlationId: command.correlationId,
        };
      }
    }

    const orderId = new Id(command.orderId);
    const existing = await this.reservationRepository.findByOrderId(orderId);
    if (existing) {
      return {
        reservationId: existing.id.toJSON(),
        status: existing.status,
        correlationId: command.correlationId,
      };
    }

    const reservationId = Id.generate();
    const items = command.items.map((row) =>
      InventoryReservationItem.create(
        reservationId,
        new Id(row.productId),
        row.productName,
        row.quantity,
      ),
    );

    // Simulação: ~85% sucesso, ~15% falha de estoque.
    const reserved = Math.random() >= 0.15;
    const reservation = reserved
      ? InventoryReservation.reserve(reservationId, orderId, items)
      : InventoryReservation.fail(
          reservationId,
          orderId,
          items,
          'Inventory unavailable (simulated)',
        );

    await this.reservationRepository.save(reservation);

    const { correlationId } = await this.domainEventPublisher.publishFrom(
      reservation,
      {
        producer: PRODUCER,
        correlationId: command.correlationId,
        causationId: command.causationId,
      },
    );

    return {
      reservationId: reservationId.toJSON(),
      status: reservation.status,
      correlationId,
    };
  }
}
