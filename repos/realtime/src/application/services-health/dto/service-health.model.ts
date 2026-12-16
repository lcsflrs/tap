import { Field, GraphQLISODateTime, Int, ObjectType } from '@nestjs/graphql';
import { HealthDependencyModel } from '../../../@core/health.resolver';

/**
 * Estado consolidado de um serviço, do ponto de vista do realtime.
 *
 * Os campos vindos do `health` remoto (`status`, `dependencies`, `uptimeSeconds`)
 * só são confiáveis quando `reachable=true`. Quando o último poll falhou,
 * `reachable=false`, `status='unreachable'`, `dependencies=[]`, `uptimeSeconds=null`
 * e `lastError` carrega a mensagem.
 */
@ObjectType('ServiceHealth')
export class ServiceHealthModel {
  @Field({ description: "Nome canônico do serviço (ex.: 'order')" })
  service: string;

  @Field({ description: 'URL do endpoint GraphQL alvejado pelo poll' })
  url: string;

  @Field({ description: 'true se o último poll respondeu com 2xx' })
  reachable: boolean;

  @Field({
    description:
      "'ok' | 'degraded' | 'unreachable' — agregado entre alcance + dependências",
  })
  status: string;

  @Field(() => [HealthDependencyModel], {
    description: 'Vazio quando o serviço está inacessível',
  })
  dependencies: HealthDependencyModel[];

  @Field(() => Int, {
    nullable: true,
    description: 'Uptime do processo remoto. Null quando inacessível.',
  })
  uptimeSeconds: number | null;

  @Field(() => GraphQLISODateTime, {
    description: 'Quando o realtime concluiu a última checagem',
  })
  lastCheckedAt: Date;

  @Field({
    nullable: true,
    description: 'Mensagem do último erro de poll (se houver)',
  })
  lastError: string | null;

  @Field(() => Int, {
    nullable: true,
    description:
      'Profundidade da DLQ terminal reportada pelo serviço. Null quando inacessível ou sem broker (ex.: api-gateway).',
  })
  dlqDepth: number | null;
}
