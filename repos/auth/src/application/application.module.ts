import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { RequestEmailOtpHandler } from "./auth/commands/request-email-otp.handler";
import { SignInGoogleHandler } from "./auth/commands/sign-in-google.handler";
import { VerifyEmailOtpHandler } from "./auth/commands/verify-email-otp.handler";
import { AuthJwtService } from "./auth/services/auth-jwt.service";
import { GoogleTokenService } from "./auth/services/google-token.service";
import { OtpService } from "./auth/services/otp.service";
import { InfrastructureModule } from "../infrastructure/infrastructure.module";

const CommandHandlers = [
  RequestEmailOtpHandler,
  VerifyEmailOtpHandler,
  SignInGoogleHandler,
];

@Module({
  imports: [CqrsModule, InfrastructureModule],
  providers: [
    ...CommandHandlers,
    OtpService,
    AuthJwtService,
    GoogleTokenService,
  ],
})
export class ApplicationModule {}
