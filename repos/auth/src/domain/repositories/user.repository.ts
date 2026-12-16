import { AuthUserStatus } from "../model/auth-user-status.enum";

export type UserRecord = {
  id: number;
  email: string;
  name: string;
  image: string | null;
  status: AuthUserStatus;
  googleSub: string | null;
};

export type UpsertUserInput = {
  email: string;
  name: string;
  image?: string | null;
  googleSub?: string | null;
};

export abstract class UserRepository {
  abstract findByEmail(email: string): Promise<UserRecord | null>;
  abstract upsertByEmail(input: UpsertUserInput): Promise<UserRecord>;
}
