import { Global, Module } from '@nestjs/common';
import { PrismaClient } from '../../../generated/prisma/client';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: PrismaClient,
      useFactory: (prisma: PrismaService) => prisma.client,
      inject: [PrismaService],
    },
  ],
  exports: [PrismaService, PrismaClient],
})
export class PrismaModule {}
