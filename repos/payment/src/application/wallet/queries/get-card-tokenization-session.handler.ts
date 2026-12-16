import { Logger } from '@nestjs/common';
import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  CardTokenizationGateway,
  CardTokenizationSession,
} from 'src/domain/repositories/card-tokenization.gateway';

export class GetCardTokenizationSessionQuery implements IQuery {
  constructor(public readonly customerId: number) {}
}

@QueryHandler(GetCardTokenizationSessionQuery)
export class GetCardTokenizationSessionHandler implements IQueryHandler<
  GetCardTokenizationSessionQuery,
  CardTokenizationSession
> {
  private readonly logger = new Logger(GetCardTokenizationSessionHandler.name);

  constructor(private readonly gateway: CardTokenizationGateway) {}

  execute(
    query: GetCardTokenizationSessionQuery,
  ): Promise<CardTokenizationSession> {
    this.logger.debug(
      `card tokenization session for customer ${query.customerId}`,
    );
    return this.gateway.createSession();
  }
}
