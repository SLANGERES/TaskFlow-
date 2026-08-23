import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { authenticate } from '../../../common/middleware/auth.middleware.js';
import prisma from '../../../infrastructure/database/prisma.js';

const getDashboardSummaryRouteSchema = {
  description: 'Retrieve task summary metrics and distribution breakdown',
  tags: ['Dashboard'],
  response: {
    200: {
      type: 'object',
      properties: {
        totalTasks: { type: 'integer' },
        pendingTasks: { type: 'integer' },
        completedTasks: { type: 'integer' },
        byStatus: {
          type: 'object',
          properties: {
            todo: { type: 'integer' },
            in_progress: { type: 'integer' },
            review: { type: 'integer' },
            done: { type: 'integer' }
          }
        },
        byPriority: {
          type: 'object',
          properties: {
            low: { type: 'integer' },
            medium: { type: 'integer' },
            high: { type: 'integer' },
            urgent: { type: 'integer' }
          }
        }
      }
    }
  }
};

export async function dashboardRoutes(fastify: FastifyInstance) {
  // Secure all dashboard endpoints
  fastify.addHook('preHandler', authenticate);

  fastify.get('/summary', { schema: getDashboardSummaryRouteSchema }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { organizationId } = request.tenantContext!;

    const [statusGroups, priorityGroups, totalTasks] = await Promise.all([
      prisma.task.groupBy({
        by: ['status'],
        where: { organizationId },
        _count: true,
      }),
      prisma.task.groupBy({
        by: ['priority'],
        where: { organizationId },
        _count: true,
      }),
      prisma.task.count({
        where: { organizationId },
      }),
    ]);

    // Build empty templates
    const byStatus = {
      todo: 0,
      in_progress: 0,
      review: 0,
      done: 0,
    };

    const byPriority = {
      low: 0,
      medium: 0,
      high: 0,
      urgent: 0,
    };

    // Populate templates
    for (const group of statusGroups) {
      const status = group.status.toLowerCase() as keyof typeof byStatus;
      if (status in byStatus) {
        byStatus[status] = group._count;
      }
    }

    for (const group of priorityGroups) {
      const priority = group.priority.toLowerCase() as keyof typeof byPriority;
      if (priority in byPriority) {
        byPriority[priority] = group._count;
      }
    }

    const completedTasks = byStatus.done;
    const pendingTasks = totalTasks - completedTasks;

    return reply.send({
      totalTasks,
      pendingTasks,
      completedTasks,
      byStatus,
      byPriority,
    });
  });
}
export default dashboardRoutes;
