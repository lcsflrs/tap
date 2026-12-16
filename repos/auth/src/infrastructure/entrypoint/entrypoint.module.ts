import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { ApplicationModule } from "../../application/application.module";
import { AuthGrpcController } from "./auth.grpc-controller";

@Module({
  imports: [CqrsModule, ApplicationModule],
  controllers: [AuthGrpcController],
})
export class EntrypointModule {}
