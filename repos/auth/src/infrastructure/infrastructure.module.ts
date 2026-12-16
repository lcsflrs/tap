import { Module } from "@nestjs/common";
import { UserRepository } from "src/domain/repositories/user.repository";
import { AuthPrismaModule } from "./prisma/prisma-kernel.module";
import { UserPrismaRepository } from "./repositories/user-prisma.repository";

@Module({
  imports: [AuthPrismaModule],
  providers: [
    UserPrismaRepository,
    { provide: UserRepository, useExisting: UserPrismaRepository },
  ],
  exports: [AuthPrismaModule, UserRepository],
})
export class InfrastructureModule {}
