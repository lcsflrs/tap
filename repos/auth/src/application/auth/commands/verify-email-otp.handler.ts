import { Transactional } from "@nestjs-cls/transactional";
import { CommandHandler, ICommand, ICommandHandler } from "@nestjs/cqrs";
import { UserRepository } from "src/domain/repositories/user.repository";
import { AuthJwtService } from "../services/auth-jwt.service";
import { OtpService } from "../services/otp.service";
import { buildSignInResult, SignInResult } from "../sign-in-result";

export class VerifyEmailOtpCommand implements ICommand {
  constructor(
    public readonly email: string,
    public readonly code: string,
  ) {}
}

@CommandHandler(VerifyEmailOtpCommand)
export class VerifyEmailOtpHandler implements ICommandHandler<
  VerifyEmailOtpCommand,
  SignInResult
> {
  constructor(
    private readonly otpService: OtpService,
    private readonly users: UserRepository,
    private readonly jwt: AuthJwtService,
  ) {}

  @Transactional()
  async execute(command: VerifyEmailOtpCommand): Promise<SignInResult> {
    const verified = await this.otpService.verify(command.email, command.code);
    const user = await this.users.upsertByEmail({
      email: verified.email,
      name: verified.fullName,
    });
    const token = await this.jwt.sign(user);
    return buildSignInResult(user, token);
  }
}
