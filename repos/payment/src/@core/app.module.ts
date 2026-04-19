import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { GraphQLModule } from '@nestjs/graphql';
import { join } from 'path';
import { OrderModule } from '../application/order/order.module';
import { PrismaModule } from '../infrastructure/prisma/prisma.module';
import { RabbitmqModule } from '../infrastructure/rabbitmq/rabbitmq.module';
import { HealthResolver } from './health.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
    }),
    CqrsModule.forRoot(),
    PrismaModule,
    RabbitmqModule,
    OrderModule,
  ],
  providers: [HealthResolver],
})
export class AppModule {}
