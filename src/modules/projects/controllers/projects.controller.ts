import { FastifyRequest, FastifyReply } from 'fastify';
import { ProjectService } from '../services/projects.service.js';
import { createProjectSchema, updateProjectSchema } from '../schemas/projects.schemas.js';
import { z } from 'zod';
import { BadRequestError } from '../../../common/errors/custom-errors.js';

const idParamSchema = z.object({
  id: z.string().uuid('Invalid project ID format'),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = createProjectSchema.parse(request.body);
    const context = request.tenantContext!;
    const project = await this.projectService.createProject(input, context);
    return reply.status(201).send(project);
  };

  get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const context = request.tenantContext!;
    const project = await this.projectService.getProject(id, context);
    return reply.send(project);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = listQuerySchema.parse(request.query);
    const context = request.tenantContext!;
    const result = await this.projectService.listProjects(context, query);
    return reply.send(result);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const input = updateProjectSchema.parse(request.body);
    const context = request.tenantContext!;
    const project = await this.projectService.updateProject(id, input, context);
    return reply.send(project);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const context = request.tenantContext!;
    await this.projectService.deleteProject(id, context);
    return reply.status(204).send();
  };
}
