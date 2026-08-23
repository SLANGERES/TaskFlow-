import { TenantContext } from '../modules/auth/types/index.js';

declare module 'fastify' {
  interface FastifyRequest {
    tenantContext?: TenantContext;
  }
}
