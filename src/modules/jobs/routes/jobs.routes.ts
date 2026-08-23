import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { OutboxRepository } from '../../../infrastructure/queue/outbox.repository.js';
import { authenticate } from '../../../common/middleware/auth.middleware.js';
import { NotFoundError } from '../../../common/errors/custom-errors.js';

const paramsSchema = z.object({
  id: z.string().uuid('Invalid job ID format'),
});

const getJobRouteSchema = {
  description: 'Retrieve transactional outbox job processing status',
  tags: ['Jobs'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Job ID' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        jobType: { type: 'string' },
        status: { type: 'string' },
        attempts: { type: 'integer' },
        errorMessage: { type: 'string', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
        metadata: {
          type: 'object',
          properties: {
            taskId: { type: 'string', format: 'uuid', nullable: true },
            userId: { type: 'string', format: 'uuid', nullable: true }
          }
        }
      }
    }
  }
};

export async function jobRoutes(fastify: FastifyInstance) {
  const outboxRepository = new OutboxRepository();

  // Secure job query endpoint
  fastify.addHook('preHandler', authenticate);

  fastify.get('/:id', { schema: getJobRouteSchema }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = paramsSchema.parse(request.params);
    
    const job = await outboxRepository.findById(id);
    if (!job) {
      throw new NotFoundError('Job not found');
    }

    // Verify tenant isolation (if payload contains organizationId, restrict query)
    const payload = job.payload as any;
    const context = request.tenantContext!;
    
    if (payload && payload.organizationId && payload.organizationId !== context.organizationId) {
      throw new NotFoundError('Job not found'); // Prevent cross-tenant information disclosure
    }

    return reply.send({
      id: job.id,
      jobType: job.jobType,
      status: job.status,
      attempts: job.attempts,
      errorMessage: job.errorMessage,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      metadata: {
        taskId: payload?.taskId,
        userId: payload?.userId,
      },
    });
  });
}
export default jobRoutes;
