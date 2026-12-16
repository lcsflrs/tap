import { AuthUserStatus as ProtoStatus } from "@tap/contracts/auth/v1";
import type {
  RequestEmailOtpResponse,
  SignInResponse,
} from "@tap/contracts/auth/v1";
import { AuthUserStatus } from "src/domain/model/auth-user-status.enum";
import type { SignInResult } from "src/application/auth/sign-in-result";

export function mapRequestEmailOtpToProto(result: {
  expiresInSeconds: number;
}): RequestEmailOtpResponse {
  return {
    ok: true,
    expiresInSeconds: result.expiresInSeconds,
  };
}

export function mapSignInToProto(result: SignInResult): SignInResponse {
  return {
    token: result.token,
    user: {
      id: result.user.id,
      name: result.user.name,
      email: result.user.email,
      image: result.user.image ?? undefined,
    },
    status: mapStatus(result.status),
    pendent: result.pendent,
    hasCreditCard: result.hasCreditCard,
  };
}

function mapStatus(status: AuthUserStatus): ProtoStatus {
  if (status === AuthUserStatus.READY) return ProtoStatus.READY;
  return ProtoStatus.PENDENT;
}
