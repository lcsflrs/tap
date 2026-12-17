import { Field, GraphQLISODateTime, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class EventLogEntry {
  @Field()
  eventId!: string;

  @Field()
  eventType!: string;

  @Field(() => Int)
  eventVersion!: number;

  @Field()
  producer!: string;

  @Field()
  correlationId!: string;

  @Field(() => String, { nullable: true })
  causationId!: string | null;

  @Field(() => GraphQLISODateTime)
  occurredAt!: Date;

  @Field(() => String, { description: 'Payload do evento serializado em JSON' })
  payloadJson!: string;

  @Field(() => String, {
    nullable: true,
    description: 'Metadata serializada em JSON',
  })
  metadataJson!: string | null;

  @Field(() => String, { nullable: true })
  orderId!: string | null;
}
