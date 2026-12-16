import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

export const CurrentCustomerId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number => {
    const gql = GqlExecutionContext.create(context);
    const req = gql.getContext<{
      req?: { user?: { customerId?: number } };
    }>().req;
    const customerId = req?.user?.customerId;
    if (typeof customerId !== 'number') {
      throw new UnauthorizedException('Missing bearer token');
    }
    return customerId;
  },
);
