import { Transactional } from '@nestjs-cls/transactional';
import { CommandHandler, ICommand, ICommandHandler } from '@nestjs/cqrs';
import { Id } from 'src/domain/@shared/id';
import { InventoryReservationItem } from 'src/domain/model/inventory-reservation-item.entity';
import { InventoryReservation } from 'src/domain/model/inventory-reservation.aggregate';
import { InventoryReservationRepository } from 'src/domain/repositories/inventory-reservation.repository';
import { DomainEventPublisher } from '../../@shared/domain-event.publisher';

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
 * Comando emitido pelo consumer de `order.created`. Reserva itens para o
 * pedido e emite `inventory.reserved` (ou `inventory.failed`) via outbox.
 */
export class ReserveInventoryCommand implements ICommand {
  constructor(
    public readonly orderId: string,
    public readonly items: ReserveInventoryItem[],
    public readonly correlationId: string,
    public readonly causationId?: string,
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
  ) {}

  @Transactional()
  async execute(
    command: ReserveInventoryCommand,
  ): Promise<ReserveInventoryResult> {
    const reservationId = Id.generate();
    const orderId = new Id(command.orderId);
    const items = command.items.map((row) =>
      InventoryReservationItem.create(
        reservationId,
        new Id(row.productId),
        row.productName,
        row.quantity,
      ),
    );

    // TODO: aqui entraria a lógica real de checagem de estoque. Por enquanto
    // sempre reserva com sucesso (placeholder didático).
    const reservation = InventoryReservation.reserve(
      reservationId,
      orderId,
      items,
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
