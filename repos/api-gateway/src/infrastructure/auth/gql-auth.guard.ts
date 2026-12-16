import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import type { Request } from 'express';
import { GatewayJwtService } from './gateway-jwt.service';

type AuthedRequest = Request & {
  user?: { customerId: number; email: string; name: string };
};

@Injectable()
export class GqlAuthGuard implements CanActivate {
  constructor(private readonly jwt: GatewayJwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = this.getRequest(context);
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Missing bearer token');
    }
    const payload = this.jwt.verify(token);
    req.user = {
      customerId: payload.customerId,
      email: payload.email,
      name: payload.name,
    };
    return true;
  }

  private getRequest(context: ExecutionContext): AuthedRequest {
    const gql = GqlExecutionContext.create(context);
    const ctx = gql.getContext<{ req?: AuthedRequest }>();
    if (ctx.req) return ctx.req;
    return context.switchToHttp().getRequest<AuthedRequest>();
  }
}
