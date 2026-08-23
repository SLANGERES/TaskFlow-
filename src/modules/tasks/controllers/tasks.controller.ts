import { FastifyRequest, FastifyReply } from 'fastify';
import { TaskService } from '../services/tasks.service.js';
import { createTaskSchema, updateTaskSchema, assignTaskSchema } from '../schemas/tasks.schemas.js';
import { z } from 'zod';
import { Status, Priority } from '@prisma/client';

const idParamSchema = z.object({
  id: z.string().uuid('Invalid task ID format'),
});

const filterQuerySchema = z.object({
  projectId: z.string().uuid('Invalid project ID format').optional(),
  status: z.nativeEnum(Status).optional(),
  priority: z.nativeEnum(Priority).optional(),
  assigneeId: z.string().uuid('Invalid assignee user ID').optional(),
  dueDateStart: z.string().datetime({ message: 'dueDateStart must be a valid ISO datetime string' }).optional(),
  dueDateEnd: z.string().datetime({ message: 'dueDateEnd must be a valid ISO datetime string' }).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  cursor: z.string().uuid('Invalid cursor UUID').optional(),
  q: z.string().optional(),
});

const bulkStatusSchema = z.object({
  taskIds: z.array(z.string().uuid('Invalid task ID format')).min(1, 'At least one task ID is required'),
  status: z.nativeEnum(Status),
});

export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const input = createTaskSchema.parse(request.body);
    const context = request.tenantContext!;
    const task = await this.taskService.createTask(input, context);
    return reply.status(201).send(task);
  };

  get = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const context = request.tenantContext!;
    const task = await this.taskService.getTask(id, context);
    return reply.send(task);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const query = filterQuerySchema.parse(request.query);
    const context = request.tenantContext!;

    const filters = {
      projectId: query.projectId,
      status: query.status,
      priority: query.priority,
      assigneeId: query.assigneeId,
      dueDateStart: query.dueDateStart,
      dueDateEnd: query.dueDateEnd,
      q: query.q,
    };

    const pagination = {
      limit: query.limit,
      offset: query.offset,
      cursor: query.cursor,
    };

    const result = await this.taskService.listTasks(context, filters, pagination);
    return reply.send(result);
  };

  update = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const input = updateTaskSchema.parse(request.body);
    const context = request.tenantContext!;
    const task = await this.taskService.updateTask(id, input, context);
    return reply.send(task);
  };

  delete = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const context = request.tenantContext!;
    await this.taskService.deleteTask(id, context);
    return reply.status(204).send();
  };

  assign = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const { userId } = assignTaskSchema.parse(request.body);
    const context = request.tenantContext!;
    const assignment = await this.taskService.assignTask(id, userId, context);
    return reply.send(assignment);
  };

  unassign = async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = idParamSchema.parse(request.params);
    const { userId } = assignTaskSchema.parse(request.body);
    const context = request.tenantContext!;
    await this.taskService.unassignTask(id, userId, context);
    return reply.status(204).send();
  };

  bulkUpdateStatus = async (request: FastifyRequest, reply: FastifyReply) => {
    const { taskIds, status } = bulkStatusSchema.parse(request.body);
    const context = request.tenantContext!;
    const batch = await this.taskService.bulkUpdateStatus(taskIds, status, context);
    return reply.send(batch);
  };
}
