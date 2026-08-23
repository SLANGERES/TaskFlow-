import { FastifyInstance } from 'fastify';
import { AuthRepository } from '../repositories/auth.repository.js';
import { AuthService } from '../services/auth.service.js';
import { AuthController } from '../controllers/auth.controller.js';
import { authenticate } from '../../../common/middleware/auth.middleware.js';

// ... (keep schemas identical)
const registerRouteSchema = {
  description: 'Register a new user and organization',
  tags: ['Auth'],
  body: {
    type: 'object',
    required: ['email', 'password', 'organizationName'],
    properties: {
      email: { type: 'string', format: 'email', description: 'User email' },
      password: { type: 'string', minLength: 8, description: 'Minimum 8 characters' },
      organizationName: { type: 'string', minLength: 2, description: 'Organization name' }
    }
  },
  response: {
    201: {
      type: 'object',
      properties: {
        userId: { type: 'string', format: 'uuid' },
        email: { type: 'string' },
        organizationId: { type: 'string', format: 'uuid' },
        organizationName: { type: 'string' },
        role: { type: 'string' }
      }
    }
  }
};

const loginRouteSchema = {
  description: 'Authenticate user and retrieve tokens',
  tags: ['Auth'],
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string' },
            organizationId: { type: 'string', format: 'uuid' },
            role: { type: 'string' }
          }
        },
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' }
      }
    }
  }
};

const refreshRouteSchema = {
  description: 'Refresh access and refresh tokens',
  tags: ['Auth'],
  body: {
    type: 'object',
    properties: {
      refreshToken: { type: 'string' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' }
      }
    }
  }
};

const logoutRouteSchema = {
  description: 'Logout user and revoke refresh token',
  tags: ['Auth'],
  response: {
    204: {
      type: 'null',
      description: 'Successfully logged out'
    }
  }
};

const logoutAllRouteSchema = {
  description: 'Logout all devices (revoke all refresh tokens for user)',
  tags: ['Auth'],
  response: {
    204: {
      type: 'null',
      description: 'Successfully logged out of all devices'
    }
  }
};

export async function authRoutes(fastify: FastifyInstance) {
  const repository = new AuthRepository();
  const service = new AuthService(repository);
  const controller = new AuthController(service);

  // Authentication rate limits: 5 attempts per minute for register/login/refresh
  const authRateLimitConfig = {
    config: {
      rateLimit: {
        max: 5,
        timeWindow: '1 minute',
        errorResponseOnly: false,
      },
    },
  };

  fastify.post('/register', { ...authRateLimitConfig, schema: registerRouteSchema }, controller.register);
  fastify.post('/login', { ...authRateLimitConfig, schema: loginRouteSchema }, controller.login);
  fastify.post('/refresh', { ...authRateLimitConfig, schema: refreshRouteSchema }, controller.refresh);
  fastify.post('/logout', { schema: logoutRouteSchema }, controller.logout);
  fastify.post('/logout-all', { preHandler: authenticate, schema: logoutAllRouteSchema }, controller.logoutAll);
}
