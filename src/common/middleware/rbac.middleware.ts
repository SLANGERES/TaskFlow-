import { FastifyRequest, FastifyReply } from 'fastify';
import { Role } from '@prisma/client';
import { ForbiddenError, UnauthorizedError } from '../errors/custom-errors.js';

export function authorize(allowedRoles: Role | Role[]) {
  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

  return async (request: FastifyRequest, reply: FastifyReply) => {
    const context = request.tenantContext;
    if (!context) {
      throw new UnauthorizedError('Authentication context missing');
    }

    if (!roles.includes(context.role)) {
      throw new ForbiddenError('Insufficient permissions to access this resource');
    }
  };
}
