import {
  Field,
  GraphQLISODateTime,
  Int,
  ObjectType,
  Query,
  Resolver,
} from "@nestjs/graphql";
import { PrismaClient } from "../../generated/prisma/client";

@ObjectType("HealthDependency")
export class HealthDependencyModel {
  @Field({ description: "ex.: 'postgres'" })
  name: string;

  @Field({ description: "'up' | 'down'" })
  status: string;

  @Field({ nullable: true, description: "Mensagem de erro quando down" })
  details: string | null;
}

@ObjectType("Health")
export class HealthModel {
  @Field({ description: "Nome canônico do serviço (ex.: 'auth')" })
  service: string;

  @Field({
    description:
      "'ok' se todas as dependências estão up, 'degraded' caso contrário",
  })
  status: string;

  @Field(() => [HealthDependencyModel])
  dependencies: HealthDependencyModel[];

  @Field(() => Int, { description: "Uptime do processo em segundos" })
  uptimeSeconds: number;

  @Field(() => GraphQLISODateTime)
  checkedAt: Date;

  @Field(() => Int, {
    nullable: true,
    description: "Sem broker no auth — sempre null.",
  })
  dlqDepth: number | null;
}

@Resolver()
export class HealthResolver {
  private readonly serviceName = "auth";

  constructor(private readonly prisma: PrismaClient) {}

  @Query(() => HealthModel, { description: "Health check do serviço" })
  async health(): Promise<HealthModel> {
    const dependencies: HealthDependencyModel[] = [await this.checkPostgres()];

    const status = dependencies.every((d) => d.status === "up")
      ? "ok"
      : "degraded";

    return {
      service: this.serviceName,
      status,
      dependencies,
      uptimeSeconds: Math.floor(process.uptime()),
      checkedAt: new Date(),
      dlqDepth: null,
    };
  }

  private async checkPostgres(): Promise<HealthDependencyModel> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { name: "postgres", status: "up", details: null };
    } catch (err) {
      return {
        name: "postgres",
        status: "down",
        details: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
