import {
  Field,
  GraphQLISODateTime,
  Int,
  ObjectType,
  Query,
  Resolver,
} from '@nestjs/graphql';
import { RabbitmqService } from '@tap/kernel/infrastructure';

@ObjectType('HealthDependency')
export class HealthDependencyModel {
  @Field({ description: "ex.: 'rabbitmq', 'postgres'" })
  name: string;

  @Field({ description: "'up' | 'down'" })
  status: string;

  @Field({ nullable: true, description: 'Mensagem de erro quando down' })
  details: string | null;
}

@ObjectType('Health')
export class HealthModel {
  @Field({ description: "Nome canônico do serviço (ex.: 'realtime')" })
  service: string;

  @Field({
    description:
      "'ok' se todas as dependências estão up, 'degraded' caso contrário",
  })
  status: string;

  @Field(() => [HealthDependencyModel])
  dependencies: HealthDependencyModel[];

  @Field(() => Int, { description: 'Uptime do processo em segundos' })
  uptimeSeconds: number;

  @Field(() => GraphQLISODateTime)
  checkedAt: Date;

  @Field(() => Int, {
    nullable: true,
    description:
      'Profundidade da DLQ terminal (tap-eda.dlq). Null quando não foi possível consultar o broker.',
  })
  dlqDepth: number | null;
}

@Resolver()
export class HealthResolver {
  private readonly serviceName = 'realtime';

  constructor(private readonly rabbit: RabbitmqService) {}

  @Query(() => HealthModel, { description: 'Health check do serviço' })
  async health(): Promise<HealthModel> {
    const dependencies: HealthDependencyModel[] = [
      {
        name: 'rabbitmq',
        status: this.rabbit.isConnected() ? 'up' : 'down',
        details: null,
      },
    ];

    const status = dependencies.every((d) => d.status === 'up')
      ? 'ok'
      : 'degraded';

    return {
      service: this.serviceName,
      status,
      dependencies,
      uptimeSeconds: Math.floor(process.uptime()),
      checkedAt: new Date(),
      dlqDepth: await this.rabbit.dlqDepth(),
    };
  }
}
