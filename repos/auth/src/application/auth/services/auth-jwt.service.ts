import { createHmac } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { UserRecord } from "src/domain/repositories/user.repository";

const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7;

function base64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

@Injectable()
export class AuthJwtService {
  private get secret(): string {
    return process.env.AUTH_JWT_SECRET ?? "dev-auth-jwt-secret-change-me";
  }

  private get ttlSeconds(): number {
    return Number(process.env.AUTH_JWT_TTL_SECONDS ?? DEFAULT_TTL_SECONDS);
  }

  async sign(user: UserRecord): Promise<string> {
    const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const now = Math.floor(Date.now() / 1000);
    const payload = base64Url(
      JSON.stringify({
        sub: String(user.id),
        email: user.email,
        name: user.name,
        status: user.status,
        iss: "tap-auth",
        iat: now,
        exp: now + this.ttlSeconds,
      }),
    );
    const data = `${header}.${payload}`;
    const signature = base64Url(
      createHmac("sha256", this.secret).update(data).digest(),
    );
    return `${data}.${signature}`;
  }
}
