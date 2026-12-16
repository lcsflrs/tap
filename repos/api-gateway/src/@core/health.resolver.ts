import {
  Field,
  GraphQLISODateTime,
  Int,
  ObjectType,
  Query,
  Resolver,
} from '@nestjs/graphql';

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
  @Field({ description: "Nome canônico do serviço (ex.: 'api-gateway')" })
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
      'Profundidade da DLQ terminal (tap-eda.dlq). Sempre null aqui — o api-gateway não tem broker.',
  })
  dlqDepth: number | null;
}

/**
 * Health do BFF: como o api-gateway não tem DB nem broker, o
 * `dependencies` vai sempre vazio. Reportar `up`/`down` dos serviços
 * upstream (`order`, etc.) **não** é responsabilidade dele — quem
 * consolida visão de cluster é o `realtime`.
 */
@Resolver()
export class HealthResolver {
  private readonly serviceName = 'api-gateway';

  @Query(() => HealthModel, { description: 'Health check do serviço' })
  health(): HealthModel {
    return {
      service: this.serviceName,
      status: 'ok',
      dependencies: [],
      uptimeSeconds: Math.floor(process.uptime()),
      checkedAt: new Date(),
      dlqDepth: null,
    };
  }
}
