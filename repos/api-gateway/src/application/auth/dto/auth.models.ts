import {
  Field,
  InputType,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';

export enum AuthUserStatusGql {
  PENDENT = 'PENDENT',
  READY = 'READY',
}

registerEnumType(AuthUserStatusGql, {
  name: 'AuthUserStatus',
  description: 'Status do cadastro do usuário autenticado',
});

@ObjectType('AuthUser')
export class AuthUserModel {
  @Field(() => Int)
  id: number;

  @Field()
  name: string;

  @Field()
  email: string;

  @Field({ nullable: true })
  image?: string | null;
}

@ObjectType('SignInPayload')
export class SignInPayload {
  @Field()
  token: string;

  @Field(() => AuthUserModel)
  user: AuthUserModel;

  @Field(() => AuthUserStatusGql)
  status: AuthUserStatusGql;

  @Field(() => [String])
  pendent: string[];

  @Field()
  hasCreditCard: boolean;
}

@ObjectType('RequestEmailOtpPayload')
export class RequestEmailOtpPayload {
  @Field()
  ok: boolean;

  @Field(() => Int)
  expiresInSeconds: number;
}

@InputType()
export class RequestEmailOtpInput {
  @Field()
  email: string;

  @Field()
  fullName: string;
}

@InputType()
export class VerifyEmailOtpInput {
  @Field()
  email: string;

  @Field()
  code: string;
}

@InputType()
export class SignInGoogleInput {
  @Field({ description: 'Access token do Google Identity Services' })
  accessToken: string;
}
