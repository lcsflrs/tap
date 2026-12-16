import { Transactional } from "@nestjs-cls/transactional";
import { CommandHandler, ICommand, ICommandHandler } from "@nestjs/cqrs";
import { UserRepository } from "src/domain/repositories/user.repository";
import { AuthJwtService } from "../services/auth-jwt.service";
import { GoogleTokenService } from "../services/google-token.service";
import { buildSignInResult, SignInResult } from "../sign-in-result";

export class SignInGoogleCommand implements ICommand {
  constructor(public readonly accessToken: string) {}
}

@CommandHandler(SignInGoogleCommand)
export class SignInGoogleHandler implements ICommandHandler<
  SignInGoogleCommand,
  SignInResult
> {
  constructor(
    private readonly google: GoogleTokenService,
    private readonly users: UserRepository,
    private readonly jwt: AuthJwtService,
  ) {}

  @Transactional()
  async execute(command: SignInGoogleCommand): Promise<SignInResult> {
    const profile = await this.google.profileFromAccessToken(
      command.accessToken,
    );
    const user = await this.users.upsertByEmail({
      email: profile.email,
      name: profile.name,
      image: profile.image,
      googleSub: profile.googleSub,
    });
    const token = await this.jwt.sign(user);
    return buildSignInResult(user, token);
  }
}
