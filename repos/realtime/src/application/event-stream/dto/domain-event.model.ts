import { Field, GraphQLISODateTime, Int, ObjectType } from '@nestjs/graphql';

/**
 * Versão GraphQL do envelope publicado no broker (ver
 * `application/@shared/domain-event.envelope.ts`).
 *
 * Não expõe `payload` como objeto tipado para não acoplar o `realtime` aos
 * tipos de payload de cada serviço — o cliente recebe `payloadJson`/`metadataJson`
 * já serializados e desempacota como achar melhor.
 */
@ObjectType('DomainEvent')
export class DomainEventModel {
  @Field()
  eventId: string;

  @Field({ description: 'Routing key da mensagem (ex.: "order.created")' })
  routingKey: string;

  @Field()
  eventType: string;

  @Field(() => Int)
  eventVersion: number;

  @Field({
    description: "Serviço produtor: 'order' | 'payment' | 'inventory' | ...",
  })
  producer: string;

  @Field()
  correlationId: string;

  @Field({ nullable: true })
  causationId: string | null;

  @Field(() => GraphQLISODateTime)
  occurredAt: Date;

  @Field(() => String, {
    description: 'Payload do evento serializado em JSON',
  })
  payloadJson: string;

  @Field(() => String, {
    nullable: true,
    description: 'Metadata serializada em JSON',
  })
  metadataJson: string | null;

  @Field(() => GraphQLISODateTime, {
    description:
      'Quando o realtime recebeu o evento do broker (útil para medir latência de fan-out)',
  })
  receivedAt: Date;
}
