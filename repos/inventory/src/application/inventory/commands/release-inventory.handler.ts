import { Transactional } from '@nestjs-cls/transactional';
import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from '@tap/kernel/domain';
import { ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY } from 'src/domain/events/routing-keys';
import { ProcessedInboundEventRepository } from '@tap/kernel/domain';
import { InventoryReservationRepository } from 'src/domain/repositories/inventory-reservation.repository';
import { DomainEventPublisher } from '@tap/kernel/application';

const PRODUCER = 'inventory-service';

export interface ReleaseInventoryResult {
  reservationId: string;
  correlationId: string;
}

export class ReleaseInventoryCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly correlationId: string,
    public readonly causationId?: string,
    public readonly inboundEventId?: string,
  ) {}
}

@CommandHandler(ReleaseInventoryCommand)
export class ReleaseInventoryHandler implements ICommandHandler<
  ReleaseInventoryCommand,
  ReleaseInventoryResult
> {
  constructor(
    private readonly reservationRepository: InventoryReservationRepository,
    private readonly domainEventPublisher: DomainEventPublisher,
    private readonly processedInbound: ProcessedInboundEventRepository,
  ) {}

  @Transactional()
  async execute(
    command: ReleaseInventoryCommand,
  ): Promise<ReleaseInventoryResult> {
    if (command.inboundEventId) {
      const isNew = await this.processedInbound.tryMarkProcessed(
        command.inboundEventId,
        ORDER_INVENTORY_RELEASE_REQUESTED_ROUTING_KEY,
      );
      if (!isNew) {
        const existing = await this.reservationRepository.findByOrderId(
          new Id(command.orderId),
        );
        return {
          reservationId: existing?.id.toJSON() ?? '',
          correlationId: command.correlationId,
        };
      }
    }

    const reservation = await this.reservationRepository.findByOrderId(
      new Id(command.orderId),
    );
    if (!reservation) {
      throw new NotFoundException(
        `Reservation not found for order ${command.orderId}`,
      );
    }

    reservation.release('Payment failed — inventory released');
    await this.reservationRepository.update(reservation);

    const { correlationId } = await this.domainEventPublisher.publishFrom(
      reservation,
      {
        producer: PRODUCER,
        correlationId: command.correlationId,
        causationId: command.causationId,
      },
    );

    return { reservationId: reservation.id.toJSON(), correlationId };
  }
}
