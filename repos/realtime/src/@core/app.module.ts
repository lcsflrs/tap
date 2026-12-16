import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { join } from 'path';
import {
  AllExceptionsFilter,
  RabbitmqModule,
} from '@tap/kernel/infrastructure';
import { EventStreamModule } from '../application/event-stream/event-stream.module';
import { ServicesHealthModule } from '../application/services-health/services-health.module';
import { EntrypointModule } from '../infrastructure/entrypoint/entrypoint.module';
import { HealthResolver } from './health.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      subscriptions: {
        'graphql-ws': true,
      },
      playground: false,
    }),
    RabbitmqModule,
    EventStreamModule,
    ServicesHealthModule,
    EntrypointModule,
  ],
  providers: [
    HealthResolver,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
