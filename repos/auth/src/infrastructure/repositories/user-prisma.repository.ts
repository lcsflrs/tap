import { Injectable } from "@nestjs/common";
import { PrismaClient } from "../../../generated/prisma/client";
import { AuthUserStatus } from "src/domain/model/auth-user-status.enum";
import {
  UpsertUserInput,
  UserRecord,
  UserRepository,
} from "src/domain/repositories/user.repository";

@Injectable()
export class UserPrismaRepository extends UserRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.prisma.user.findUnique({ where: { email } });
    return row ? this.map(row) : null;
  }

  async upsertByEmail(input: UpsertUserInput): Promise<UserRecord> {
    const email = input.email.toLowerCase().trim();
    const row = await this.prisma.user.upsert({
      where: { email },
      create: {
        email,
        name: input.name.trim(),
        image: input.image ?? null,
        googleSub: input.googleSub ?? null,
        status: AuthUserStatus.READY,
      },
      update: {
        name: input.name.trim(),
        ...(input.image !== undefined ? { image: input.image } : {}),
        ...(input.googleSub ? { googleSub: input.googleSub } : {}),
      },
    });
    return this.map(row);
  }

  private map(row: {
    id: number;
    email: string;
    name: string;
    image: string | null;
    status: string;
    googleSub: string | null;
  }): UserRecord {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      image: row.image,
      status: row.status as AuthUserStatus,
      googleSub: row.googleSub,
    };
  }
}
