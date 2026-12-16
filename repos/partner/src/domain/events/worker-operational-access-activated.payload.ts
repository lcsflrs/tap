import { WorkerRole } from '../model/worker-role.enum';

export type WorkerOperationalAccessActivatedPayload = {
  operationId: string;
  workerId: string;
  authSubjectId: string;
  role: WorkerRole;
  activatedAt: string;
};
