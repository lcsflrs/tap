import { Id } from '@tap/kernel/domain';

export abstract class WorkerIdentityGateway {
  abstract exists(authSubjectId: Id): Promise<boolean>;
}
