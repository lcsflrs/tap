import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from "@nestjs/common";
import { PrismaClient } from "../../../../generated/prisma/client";

const DEFAULT_TTL_SECONDS = 600;
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_RESEND_COOLDOWN_SECONDS = 30;
export const NON_PROD_OTP_CODE = "123456";

export function issueOtpCode(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  if (nodeEnv === "production") {
    return String(randomInt(0, 1_000_000)).padStart(6, "0");
  }
  return NON_PROD_OTP_CODE;
}

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(private readonly prisma: PrismaClient) {}

  get ttlSeconds(): number {
    return Number(process.env.AUTH_OTP_TTL_SECONDS ?? DEFAULT_TTL_SECONDS);
  }

  private get pepper(): string {
    return process.env.AUTH_OTP_PEPPER ?? "dev-otp-pepper-change-me";
  }

  private get maxAttempts(): number {
    return Number(process.env.AUTH_OTP_MAX_ATTEMPTS ?? DEFAULT_MAX_ATTEMPTS);
  }

  private get resendCooldownSeconds(): number {
    return Number(
      process.env.AUTH_OTP_RESEND_COOLDOWN_SECONDS ??
        DEFAULT_RESEND_COOLDOWN_SECONDS,
    );
  }

  async request(
    email: string,
    fullName: string,
  ): Promise<{ expiresInSeconds: number }> {
    const normalizedEmail = email.toLowerCase().trim();
    this.assertEmail(normalizedEmail);
    const name = fullName.trim();
    if (!name) {
      throw new BadRequestException("fullName is required");
    }

    const latest = await this.prisma.emailOtp.findFirst({
      where: { email: normalizedEmail, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });

    if (latest) {
      const elapsedMs = Date.now() - latest.createdAt.getTime();
      if (elapsedMs < this.resendCooldownSeconds * 1000) {
        throw new HttpException(
          "Please wait before requesting another code",
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    await this.prisma.emailOtp.updateMany({
      where: { email: normalizedEmail, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const code = issueOtpCode();
    const expiresAt = new Date(Date.now() + this.ttlSeconds * 1000);

    await this.prisma.emailOtp.create({
      data: {
        email: normalizedEmail,
        fullName: name,
        codeHash: this.hash(code),
        expiresAt,
      },
    });

    if (process.env.NODE_ENV !== "production") {
      this.logger.log(
        `OTP for ${normalizedEmail}: ${code} (expires ${expiresAt.toISOString()})`,
      );
    }

    return { expiresInSeconds: this.ttlSeconds };
  }

  async verify(
    email: string,
    code: string,
  ): Promise<{ email: string; fullName: string }> {
    const normalizedEmail = email.toLowerCase().trim();
    this.assertEmail(normalizedEmail);

    const otp = await this.prisma.emailOtp.findFirst({
      where: { email: normalizedEmail, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });

    if (!otp || otp.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException("Invalid or expired code");
    }

    if (otp.attempts >= this.maxAttempts) {
      throw new HttpException(
        "Too many invalid attempts",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const matches = this.hashesMatch(this.hash(code.trim()), otp.codeHash);
    if (!matches) {
      await this.prisma.emailOtp.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException("Invalid or expired code");
    }

    await this.prisma.emailOtp.update({
      where: { id: otp.id },
      data: { consumedAt: new Date() },
    });

    return { email: normalizedEmail, fullName: otp.fullName };
  }

  private assertEmail(email: string): void {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("Invalid email");
    }
  }

  private hash(code: string): string {
    return createHash("sha256").update(`${this.pepper}:${code}`).digest("hex");
  }

  private hashesMatch(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  }
}
