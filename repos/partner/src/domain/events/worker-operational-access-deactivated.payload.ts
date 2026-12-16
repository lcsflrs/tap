import { WorkerRole } from '../model/worker-role.enum';

export type WorkerOperationalAccessDeactivatedPayload = {
  operationId: string;
  workerId: string;
  authSubjectId: string;
  role: WorkerRole;
  deactivatedAt: string;
};
