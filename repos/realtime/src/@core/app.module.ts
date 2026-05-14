import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { join } from 'path';
import { EventStreamModule } from '../application/event-stream/event-stream.module';
import { ServicesHealthModule } from '../application/services-health/services-health.module';
import { EntrypointModule } from '../infrastructure/entrypoint/entrypoint.module';
import { AllExceptionsFilter } from '../infrastructure/filters/all-exceptions.filter';
import { RabbitmqModule } from '../infrastructure/rabbitmq/rabbitmq.module';
import { HealthResolver } from './health.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      // Subscriptions transitam por WebSocket via graphql-ws (especificação
      // moderna). Mantemos só este transport — o legado subscriptions-transport-ws
      // está deprecado e não vamos suportar.
      subscriptions: {
        'graphql-ws': true,
      },
      // Permite que o GraphQL Playground/IDE inicie subscriptions a partir
      // do mesmo origin que serve a HTTP API.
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
