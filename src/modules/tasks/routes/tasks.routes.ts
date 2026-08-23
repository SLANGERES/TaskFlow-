import { FastifyInstance } from 'fastify';
import { TaskRepository } from '../repositories/tasks.repository.js';
import { TaskAssignmentRepository } from '../repositories/assignments.repository.js';
import { TaskService } from '../services/tasks.service.js';
import { TaskController } from '../controllers/tasks.controller.js';
import { authenticate } from '../../../common/middleware/auth.middleware.js';

const createTaskRouteSchema = {
  description: 'Create a new task',
  tags: ['Tasks'],
  body: {
    type: 'object',
    required: ['projectId', 'title'],
    properties: {
      projectId: { type: 'string', format: 'uuid', description: 'Project ID' },
      title: { type: 'string', minLength: 2, description: 'Task title' },
      description: { type: 'string', description: 'Optional description' },
      status: { type: 'string', enum: ['todo', 'in_progress', 'review', 'done'], default: 'todo' },
      priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
      dueDate: { type: 'string', format: 'date-time', description: 'Optional ISO datetime due date' }
    }
  },
  response: {
    201: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        projectId: { type: 'string', format: 'uuid' },
        title: { type: 'string' },
        description: { type: 'string', nullable: true },
        status: { type: 'string' },
        priority: { type: 'string' },
        dueDate: { type: 'string', format: 'date-time', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const listTasksRouteSchema = {
  description: 'List and filter tasks for the organization',
  tags: ['Tasks'],
  querystring: {
    type: 'object',
    properties: {
      projectId: { type: 'string', format: 'uuid' },
      status: { type: 'string', enum: ['todo', 'in_progress', 'review', 'done'] },
      priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
      assigneeId: { type: 'string', format: 'uuid' },
      dueDateStart: { type: 'string', format: 'date-time' },
      dueDateEnd: { type: 'string', format: 'date-time' },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
      offset: { type: 'integer', minimum: 0, default: 0 },
      cursor: { type: 'string', format: 'uuid' },
      q: { type: 'string', description: 'Full-text search query' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              projectId: { type: 'string', format: 'uuid' },
              title: { type: 'string' },
              status: { type: 'string' },
              priority: { type: 'string' },
              dueDate: { type: 'string', format: 'date-time', nullable: true },
              assignees: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    userId: { type: 'string', format: 'uuid' },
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
          }
        },
        nextCursor: { type: 'string', format: 'uuid', nullable: true }
      }
    }
  }
};

const getTaskRouteSchema = {
  description: 'Get task details by ID',
  tags: ['Tasks'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        projectId: { type: 'string', format: 'uuid' },
        title: { type: 'string' },
        description: { type: 'string', nullable: true },
        status: { type: 'string' },
        priority: { type: 'string' },
        dueDate: { type: 'string', format: 'date-time', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const updateTaskRouteSchema = {
  description: 'Update task details',
  tags: ['Tasks'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  body: {
    type: 'object',
    properties: {
      title: { type: 'string', minLength: 2 },
      description: { type: 'string' },
      status: { type: 'string', enum: ['todo', 'in_progress', 'review', 'done'] },
      priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
      dueDate: { type: 'string', format: 'date-time', nullable: true }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        projectId: { type: 'string', format: 'uuid' },
        title: { type: 'string' },
        description: { type: 'string', nullable: true },
        status: { type: 'string' },
        priority: { type: 'string' },
        dueDate: { type: 'string', format: 'date-time', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const deleteTaskRouteSchema = {
  description: 'Delete a task',
  tags: ['Tasks'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  response: {
    204: {
      type: 'null',
      description: 'Task deleted successfully'
    }
  }
};

const assignTaskRouteSchema = {
  description: 'Assign a user to a task',
  tags: ['Tasks'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  body: {
    type: 'object',
    required: ['userId'],
    properties: {
      userId: { type: 'string', format: 'uuid', description: 'User ID to assign' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        taskId: { type: 'string', format: 'uuid' },
        userId: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        assignedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const unassignTaskRouteSchema = {
  description: 'Unassign a user from a task',
  tags: ['Tasks'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Task ID' }
    }
  },
  body: {
    type: 'object',
    required: ['userId'],
    properties: {
      userId: { type: 'string', format: 'uuid', description: 'User ID to unassign' }
    }
  },
  response: {
    204: {
      type: 'null',
      description: 'User successfully unassigned'
    }
  }
};

const bulkStatusRouteSchema = {
  description: 'Bulk update status of multiple tasks in the organization',
  tags: ['Tasks'],
  body: {
    type: 'object',
    required: ['taskIds', 'status'],
    properties: {
      taskIds: {
        type: 'array',
        items: { type: 'string', format: 'uuid' },
        minItems: 1,
        description: 'List of task IDs to update'
      },
      status: { type: 'string', enum: ['todo', 'in_progress', 'review', 'done'], description: 'New status' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        count: { type: 'integer', description: 'Number of updated tasks' }
      }
    }
  }
};

export async function taskRoutes(fastify: FastifyInstance) {
  const repository = new TaskRepository();
  const assignmentRepository = new TaskAssignmentRepository();
  const service = new TaskService(repository, assignmentRepository);
  const controller = new TaskController(service);

  // Authenticate all routes in this router
  fastify.addHook('preHandler', authenticate);

  fastify.post('/', { schema: createTaskRouteSchema }, controller.create);
  fastify.get('/', { schema: listTasksRouteSchema }, controller.list);
  fastify.patch('/bulk-status', { schema: bulkStatusRouteSchema }, controller.bulkUpdateStatus);
  fastify.get('/:id', { schema: getTaskRouteSchema }, controller.get);
  fastify.put('/:id', { schema: updateTaskRouteSchema }, controller.update);
  fastify.delete('/:id', { schema: deleteTaskRouteSchema }, controller.delete);

  // Task assignment routes
  fastify.post('/:id/assign', { schema: assignTaskRouteSchema }, controller.assign);
  fastify.post('/:id/unassign', { schema: unassignTaskRouteSchema }, controller.unassign);
}
export default taskRoutes;
