export const DOMAIN_EVENT_DELEGATE = Symbol('DOMAIN_EVENT_DELEGATE');

export type DomainEventDelegateName =
  | 'orderDomainEvent'
  | 'paymentDomainEvent'
  | 'inventoryDomainEvent'
  | 'partnerDomainEvent';

export const KERNEL_PRISMA_CLIENT = Symbol('KERNEL_PRISMA_CLIENT');

export const PRISMA_MODULE_OPTIONS = Symbol('PRISMA_MODULE_OPTIONS');

export interface PrismaModuleOptions {
  connectionString: string;
  schema: string;
  // Service-specific generated PrismaClient; constructor shape varies by Prisma version.
  Client: new (options?: Record<string, unknown>) => Record<string, unknown>;
}
