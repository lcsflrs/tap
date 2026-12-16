import { Args, Mutation, Resolver } from '@nestjs/graphql';
import {
  RequestEmailOtpInput,
  RequestEmailOtpPayload,
  SignInGoogleInput,
  SignInPayload,
  VerifyEmailOtpInput,
} from '../../application/auth/dto/auth.models';
import { AuthClient } from '../clients/auth.client';

@Resolver()
export class AuthResolver {
  constructor(private readonly authClient: AuthClient) {}

  @Mutation(() => RequestEmailOtpPayload, {
    description: 'Solicita código OTP por email (delega ao auth)',
  })
  requestEmailOtp(
    @Args('input') input: RequestEmailOtpInput,
  ): Promise<RequestEmailOtpPayload> {
    return this.authClient.requestEmailOtp(input.email, input.fullName);
  }

  @Mutation(() => SignInPayload, {
    description: 'Verifica OTP e devolve sessão JWT',
  })
  verifyEmailOtp(
    @Args('input') input: VerifyEmailOtpInput,
  ): Promise<SignInPayload> {
    return this.authClient.verifyEmailOtp(input.email, input.code);
  }

  @Mutation(() => SignInPayload, {
    description: 'Login Google via access token (delega ao auth)',
  })
  signInGoogle(
    @Args('input') input: SignInGoogleInput,
  ): Promise<SignInPayload> {
    return this.authClient.signInGoogle(input.accessToken);
  }
}
