import { FastifyInstance } from 'fastify';
import { ProjectRepository } from '../repositories/projects.repository.js';
import { ProjectService } from '../services/projects.service.js';
import { ProjectController } from '../controllers/projects.controller.js';
import { authenticate } from '../../../common/middleware/auth.middleware.js';
import { authorize } from '../../../common/middleware/rbac.middleware.js';
import { Role } from '@prisma/client';

const createProjectRouteSchema = {
  description: 'Create a new project',
  tags: ['Projects'],
  body: {
    type: 'object',
    required: ['name'],
    properties: {
      name: { type: 'string', minLength: 2, description: 'Project name' },
      description: { type: 'string', description: 'Optional project description' }
    }
  },
  response: {
    201: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        description: { type: 'string', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const listProjectsRouteSchema = {
  description: 'List all projects for the organization',
  tags: ['Projects'],
  querystring: {
    type: 'object',
    properties: {
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
      offset: { type: 'integer', minimum: 0, default: 0 }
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
              organizationId: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
              description: { type: 'string', nullable: true },
              createdAt: { type: 'string', format: 'date-time' },
              updatedAt: { type: 'string', format: 'date-time' }
            }
          }
        },
        total: { type: 'integer' },
        limit: { type: 'integer' },
        offset: { type: 'integer' }
      }
    }
  }
};

const getProjectRouteSchema = {
  description: 'Get project details by ID',
  tags: ['Projects'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Project ID' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        description: { type: 'string', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const updateProjectRouteSchema = {
  description: 'Update project details',
  tags: ['Projects'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Project ID' }
    }
  },
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 2 },
      description: { type: 'string' }
    }
  },
  response: {
    200: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        organizationId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        description: { type: 'string', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  }
};

const deleteProjectRouteSchema = {
  description: 'Delete a project',
  tags: ['Projects'],
  params: {
    type: 'object',
    required: ['id'],
    properties: {
      id: { type: 'string', format: 'uuid', description: 'Project ID' }
    }
  },
  response: {
    204: {
      type: 'null',
      description: 'Project deleted successfully'
    }
  }
};

export async function projectRoutes(fastify: FastifyInstance) {
  const repository = new ProjectRepository();
  const service = new ProjectService(repository);
  const controller = new ProjectController(service);

  // Secure all routes inside this module with authentication
  fastify.addHook('preHandler', authenticate);

  fastify.post('/', { schema: createProjectRouteSchema }, controller.create);
  fastify.get('/', { schema: listProjectsRouteSchema }, controller.list);
  fastify.get('/:id', { schema: getProjectRouteSchema }, controller.get);
  fastify.put('/:id', { schema: updateProjectRouteSchema }, controller.update);
  
  // Scoped authorization check for project deletion
  fastify.delete('/:id', { 
    preHandler: [authorize(Role.org_admin)],
    schema: deleteProjectRouteSchema
  }, controller.delete);
}
export default projectRoutes;
