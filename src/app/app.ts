import fastify, { FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { errorHandler } from '../common/middleware/error-handler.middleware.js';
import { authRoutes } from '../modules/auth/routes/auth.routes.js';
import { projectRoutes } from '../modules/projects/routes/projects.routes.js';
import { taskRoutes } from '../modules/tasks/routes/tasks.routes.js';
import { commentRoutes } from '../modules/comments/routes/comments.routes.js';
import { jobRoutes } from '../modules/jobs/routes/jobs.routes.js';
import { dashboardRoutes } from '../modules/dashboard/routes/dashboard.routes.js';
import cors from '@fastify/cors';

export async function buildApp(): Promise<FastifyInstance> {
  const app = fastify({
    logger: {
      transport: process.env.NODE_ENV === 'development'
        ? {
            target: 'pino-pretty',
            options: {
              translateTime: 'HH:MM:ss Z',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
    },
  });
  await app.register(cors, {
    origin: [
      'http://localhost:3000',
      'https://taskflowassignment.onrender.com',
    ].filter(Boolean),
    credentials: true,
  });

  // Register cookie support
  await app.register(cookie);

  // Register rate limiting
  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
  });
  
  // Register Swagger documentation engine
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'TaskFlow Multi-Tenant API',
        description: 'Production-ready TaskFlow backend REST API documentation',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
      security: [
        {
          bearerAuth: [],
        },
      ],
    },
  });

  // Register Swagger UI
  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
    },
  });

  // Set global error handler
  app.setErrorHandler(errorHandler);

  // Register routes
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(projectRoutes, { prefix: '/projects' });
  await app.register(taskRoutes, { prefix: '/tasks' });
  await app.register(commentRoutes, { prefix: '/tasks/:taskId/comments' });
  await app.register(jobRoutes, { prefix: '/jobs' });
  await app.register(dashboardRoutes, { prefix: '/dashboard' });

  // Health check
  app.get('/health', async () => {
    return { status: 'healthy', timestamp: new Date() };
  });

  return app;
}

export default buildApp;
