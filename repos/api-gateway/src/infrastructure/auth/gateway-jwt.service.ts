import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';

function base64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input;
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export type GatewayJwtPayload = {
  customerId: number;
  email: string;
  name: string;
};

@Injectable()
export class GatewayJwtService {
  private get secret(): string {
    return process.env.AUTH_JWT_SECRET ?? 'dev-auth-jwt-secret-change-me';
  }

  verify(token: string): GatewayJwtPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid token');
    }
    const [header, payload, signature] = parts;
    const data = `${header}.${payload}`;
    const expected = base64Url(
      createHmac('sha256', this.secret).update(data).digest(),
    );
    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expected);
    if (
      sigBuf.length !== expectedBuf.length ||
      !timingSafeEqual(sigBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid token');
    }

    let parsed: {
      sub?: string;
      iss?: string;
      exp?: number;
      email?: string;
      name?: string;
    };
    try {
      parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    if (parsed.iss !== 'tap-auth') {
      throw new UnauthorizedException('Invalid token');
    }
    const now = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== 'number' || parsed.exp < now) {
      throw new UnauthorizedException('Token expired');
    }
    const customerId = Number(parsed.sub);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      throw new UnauthorizedException('Invalid token');
    }
    return {
      customerId,
      email: typeof parsed.email === 'string' ? parsed.email : '',
      name: typeof parsed.name === 'string' ? parsed.name : '',
    };
  }
}
