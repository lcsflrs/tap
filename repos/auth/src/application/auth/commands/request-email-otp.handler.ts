import { Transactional } from "@nestjs-cls/transactional";
import { CommandHandler, ICommand, ICommandHandler } from "@nestjs/cqrs";
import { OtpService } from "../services/otp.service";

export class RequestEmailOtpCommand implements ICommand {
  constructor(
    public readonly email: string,
    public readonly fullName: string,
  ) {}
}

@CommandHandler(RequestEmailOtpCommand)
export class RequestEmailOtpHandler implements ICommandHandler<
  RequestEmailOtpCommand,
  { expiresInSeconds: number }
> {
  constructor(private readonly otpService: OtpService) {}

  @Transactional()
  async execute(
    command: RequestEmailOtpCommand,
  ): Promise<{ expiresInSeconds: number }> {
    return this.otpService.request(command.email, command.fullName);
  }
}
