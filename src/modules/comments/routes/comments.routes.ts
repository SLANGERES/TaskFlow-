import { FastifyInstance } from 'fastify';
import { CommentRepository } from '../repositories/comments.repository.js';
import { CommentService } from '../services/comments.service.js';
import { CommentController } from '../controllers/comments.controller.js';
import { authenticate } from '../../../common/middleware/auth.middleware.js';

const createCommentRouteSchema = {
  description: 'Create a comment on a task',
  tags: ['Comments'],
  params: {
    type: 'object',
    required: ['taskId'],
    properties: {
      taskId: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  body: {
    type: 'object',
    required: ['content'],
    properties: {
      content: { type: 'string', minLength: 1, description: 'Comment content text' }
    }
  },
  response: {
    201: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        taskId: { type: 'string', format: 'uuid' },
        userId: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        content: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const listCommentsRouteSchema = {
  description: 'List all comments for a task',
  tags: ['Comments'],
  params: {
    type: 'object',
    required: ['taskId'],
    properties: {
      taskId: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  response: {
    200: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          taskId: { type: 'string', format: 'uuid' },
          userId: { type: 'string', format: 'uuid' },
          organizationId: { type: 'string', format: 'uuid' },
          content: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          user: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              email: { type: 'string' }
            }
          }
        }
      }
    }
  }
};

export async function commentRoutes(fastify: FastifyInstance) {
  const repository = new CommentRepository();
  const service = new CommentService(repository);
  const controller = new CommentController(service);

  // Secure all comment routes
  fastify.addHook('preHandler', authenticate);

  fastify.post('/', { schema: createCommentRouteSchema }, controller.create);
  fastify.get('/', { schema: listCommentsRouteSchema }, controller.list);
}
export default commentRoutes;
