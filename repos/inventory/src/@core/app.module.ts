import { ClsPluginTransactional } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { GraphQLModule } from '@nestjs/graphql';
import { APP_FILTER } from '@nestjs/core';
import { ClsModule } from 'nestjs-cls';
import { join } from 'path';
import { AllExceptionsFilter } from '@tap/kernel/infrastructure';
import { PrismaClient } from '../../generated/prisma/client';
import { ApplicationModule } from '../application/application.module';
import { EntrypointModule } from '../infrastructure/entrypoint/entrypoint.module';
import { InfrastructureModule } from '../infrastructure/infrastructure.module';
import { InventoryPrismaModule } from '../infrastructure/prisma/prisma-kernel.module';
import { HealthResolver } from './health.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
    }),
    ClsModule.forRoot({
      plugins: [
        new ClsPluginTransactional({
          imports: [InventoryPrismaModule],
          adapter: new TransactionalAdapterPrisma({
            prismaInjectionToken: PrismaClient,
            sqlFlavor: 'postgresql',
          }),
        }),
      ],
    }),
    CqrsModule.forRoot(),
    InfrastructureModule,
    ApplicationModule,
    EntrypointModule,
  ],
  providers: [
    HealthResolver,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
