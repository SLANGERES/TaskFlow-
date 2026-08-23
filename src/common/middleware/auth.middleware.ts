import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/custom-errors.js';
import config from '../../config/index.js';
import { JWTPayload } from '../../modules/auth/types/index.js';

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Authentication token missing or invalid');
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
    
    if (!decoded.sub || !decoded.orgId || !decoded.role) {
      throw new UnauthorizedError('Invalid token claims');
    }

    request.tenantContext = {
      userId: decoded.sub,
      organizationId: decoded.orgId,
      role: decoded.role,
    };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('Token has expired');
    }
    throw new UnauthorizedError('Authentication failed');
  }
}
