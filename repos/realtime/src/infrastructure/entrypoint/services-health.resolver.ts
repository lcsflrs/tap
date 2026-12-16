import { Query, Resolver, Subscription } from '@nestjs/graphql';
import { ServiceHealthModel } from '../../application/services-health/dto/service-health.model';
import { ServicesHealthService } from '../../application/services-health/services-health.service';

type ServicesHealthPayload = { servicesHealth: ServiceHealthModel };

@Resolver()
export class ServicesHealthResolver {
  constructor(private readonly state: ServicesHealthService) {}

  @Query(() => [ServiceHealthModel], {
    description:
      'Snapshot do health de todos os serviços observados pelo realtime',
  })
  servicesHealth(): ServiceHealthModel[] {
    return this.state.snapshot();
  }

  @Subscription(() => ServiceHealthModel, {
    description:
      'Stream de atualizações de health (emite a cada poll de qualquer serviço)',
    resolve: (payload: ServicesHealthPayload) => payload.servicesHealth,
  })
  serviceHealthChanged() {
    return this.state.asyncIterator();
  }
}
