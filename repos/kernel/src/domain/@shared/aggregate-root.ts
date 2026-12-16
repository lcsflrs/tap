import { AggregateRoot as AggregateRootNest } from '@nestjs/cqrs';
import { Entity } from './entity';
import { Id } from './id';

export abstract class AggregateRoot
  extends AggregateRootNest
  implements Entity
{
  id: Id;

  constructor(id: Id) {
    super();
    this.id = id;
  }
}
