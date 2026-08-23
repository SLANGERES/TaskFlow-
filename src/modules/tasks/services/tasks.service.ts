import { Task } from '@prisma/client';
import { TaskRepository, TaskFilters } from '../repositories/tasks.repository.js';
import { TaskAssignmentRepository } from '../repositories/assignments.repository.js';
import { CreateTaskInput, UpdateTaskInput } from '../schemas/tasks.schemas.js';
import { NotFoundError, BadRequestError, ConflictError } from '../../../common/errors/custom-errors.js';
import { TenantContext } from '../../auth/types/index.js';
import prisma from '../../../infrastructure/database/prisma.js';
import { enqueueNotificationJob } from '../../../infrastructure/queue/bullmq.js';

export class TaskService {
  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly assignmentRepository: TaskAssignmentRepository
  ) {}

  async createTask(input: CreateTaskInput, context: TenantContext): Promise<Task> {
    try {
      const dueDate = input.dueDate ? new Date(input.dueDate) : null;
      return await this.taskRepository.create({
        ...input,
        dueDate,
        organizationId: context.organizationId,
      });
    } catch (err: any) {
      throw new BadRequestError(err.message || 'Failed to create task');
    }
  }

  async getTask(id: string, context: TenantContext): Promise<Task> {
    const task = await this.taskRepository.findById(id, context.organizationId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }
    return task;
  }

  async listTasks(
    context: TenantContext,
    filters: TaskFilters = {},
    pagination: { limit?: number; offset?: number; cursor?: string } = {}
  ): Promise<{ data: Task[]; total: number; limit: number; offset?: number; nextCursor?: string }> {
    const limit = pagination.limit ?? 20;

    const [data, total] = await Promise.all([
      this.taskRepository.findAll(context.organizationId, filters, pagination),
      this.taskRepository.count(context.organizationId, filters),
    ]);

    let nextCursor: string | undefined;
    if (data.length > 0 && data.length === limit) {
      nextCursor = data[data.length - 1].id;
    }

    return {
      data,
      total,
      limit,
      offset: pagination.offset,
      nextCursor,
    };
  }

  async updateTask(id: string, input: UpdateTaskInput, context: TenantContext): Promise<Task> {
    const { dueDate: rawDueDate, ...updateFields } = input;
    const dueDate = rawDueDate === null ? null : (rawDueDate ? new Date(rawDueDate) : undefined);
    
    const task = await this.taskRepository.update(id, context.organizationId, {
      ...updateFields,
      ...(dueDate !== undefined ? { dueDate } : {}),
    });

    if (!task) {
      throw new NotFoundError('Task not found');
    }
    return task;
  }

  async deleteTask(id: string, context: TenantContext): Promise<void> {
    const task = await this.taskRepository.delete(id, context.organizationId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }
  }

  async assignTask(taskId: string, assigneeId: string, context: TenantContext) {
    const organizationId = context.organizationId;

    const result = await prisma.$transaction(async (tx) => {
      // 1. Validate task exists in organization
      const task = await tx.task.findFirst({
        where: { id: taskId, organizationId },
      });
      if (!task) {
        throw new NotFoundError('Task not found');
      }

      // 2. Validate assignee belongs to same organization
      const member = await tx.orgMember.findUnique({
        where: {
          organizationId_userId: { organizationId, userId: assigneeId },
        },
      });
      if (!member) {
        throw new BadRequestError('Assignee user does not belong to this organization');
      }

      // 3. Check if already assigned
      const existing = await tx.taskAssignment.findUnique({
        where: {
          taskId_userId: { taskId, userId: assigneeId },
        },
      });
      if (existing) {
        throw new ConflictError('User is already assigned to this task');
      }

      // 4. Persist assignment
      const assignment = await tx.taskAssignment.create({
        data: {
          taskId,
          userId: assigneeId,
          organizationId,
        },
      });

      // 5. Create outbox job record
      const outboxJob = await tx.outboxJob.create({
        data: {
          jobType: 'TASK_ASSIGNED_NOTIFICATION',
          payload: {
            taskId,
            userId: assigneeId,
            organizationId,
          },
          status: 'pending',
        },
      });

      return { assignment, outboxJob };
    });

    // 6. Enqueue job immediately post-commit
    await enqueueNotificationJob(result.outboxJob.id, result.outboxJob.jobType, result.outboxJob.payload);

    return result.assignment;
  }

  async unassignTask(taskId: string, assigneeId: string, context: TenantContext) {
    const organizationId = context.organizationId;

    const task = await this.taskRepository.findById(taskId, organizationId);
    if (!task) {
      throw new NotFoundError('Task not found');
    }

    const unassigned = await this.assignmentRepository.unassign(taskId, assigneeId, organizationId);
    if (!unassigned) {
      throw new NotFoundError('Task assignment not found');
    }

    return unassigned;
  }

  async bulkUpdateStatus(taskIds: string[], status: any, context: TenantContext) {
    return this.taskRepository.bulkUpdateStatus(taskIds, context.organizationId, status);
  }
}
