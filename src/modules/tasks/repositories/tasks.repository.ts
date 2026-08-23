import { Task, Prisma } from '@prisma/client';
import prisma from '../../../infrastructure/database/prisma.js';

export interface TaskFilters {
  projectId?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  dueDateStart?: string;
  dueDateEnd?: string;
}

export class TaskRepository {
  async create(data: {
    projectId: string;
    organizationId: string;
    title: string;
    description?: string;
    status?: any;
    priority?: any;
    dueDate?: Date | null;
  }): Promise<Task> {
    // Verify that the project exists and belongs to the same organization
    const project = await prisma.project.findFirst({
      where: {
        id: data.projectId,
        organizationId: data.organizationId,
      },
    });

    if (!project) {
      throw new Error('Project not found in this organization');
    }

    return prisma.task.create({
      data,
    });
  }

  async findById(id: string, organizationId: string): Promise<Task | null> {
    return prisma.task.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
        comments: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });
  }

  async findAll(
    organizationId: string,
    filters: TaskFilters = {},
    pagination: { limit?: number; offset?: number; cursor?: string } = {}
  ): Promise<Task[]> {
    const limit = pagination.limit ?? 20;
    const offset = pagination.offset;
    const cursor = pagination.cursor;

    const where: Prisma.TaskWhereInput = {
      organizationId,
    };

    if (filters.projectId) {
      where.projectId = filters.projectId;
    }
    if (filters.status) {
      where.status = filters.status as any;
    }
    if (filters.priority) {
      where.priority = filters.priority as any;
    }
    if (filters.assigneeId) {
      where.assignments = {
        some: {
          userId: filters.assigneeId,
        },
      };
    }
    if (filters.dueDateStart || filters.dueDateEnd) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (filters.dueDateStart) {
        dateFilter.gte = new Date(filters.dueDateStart);
      }
      if (filters.dueDateEnd) {
        dateFilter.lte = new Date(filters.dueDateEnd);
      }
      where.dueDate = dateFilter;
    }

    const queryOptions: Prisma.TaskFindManyArgs = {
      where,
      take: limit,
      include: {
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: {
        id: 'asc', // Stable ordering for cursor pagination
      },
    };

    if (cursor) {
      queryOptions.cursor = { id: cursor };
      queryOptions.skip = 1; // Skip the cursor element itself
    } else if (offset !== undefined) {
      queryOptions.skip = offset;
    }

    return prisma.task.findMany(queryOptions);
  }

  async count(organizationId: string, filters: TaskFilters = {}): Promise<number> {
    const where: Prisma.TaskWhereInput = {
      organizationId,
    };

    if (filters.projectId) {
      where.projectId = filters.projectId;
    }
    if (filters.status) {
      where.status = filters.status as any;
    }
    if (filters.priority) {
      where.priority = filters.priority as any;
    }
    if (filters.assigneeId) {
      where.assignments = {
        some: {
          userId: filters.assigneeId,
        },
      };
    }
    if (filters.dueDateStart || filters.dueDateEnd) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (filters.dueDateStart) {
        dateFilter.gte = new Date(filters.dueDateStart);
      }
      if (filters.dueDateEnd) {
        dateFilter.lte = new Date(filters.dueDateEnd);
      }
      where.dueDate = dateFilter;
    }

    return prisma.task.count({ where });
  }

  async update(id: string, organizationId: string, data: Partial<Task>): Promise<Task | null> {
    const task = await this.findById(id, organizationId);
    if (!task) return null;

    return prisma.task.update({
      where: {
        id,
      },
      data,
    });
  }

  async delete(id: string, organizationId: string): Promise<Task | null> {
    const task = await this.findById(id, organizationId);
    if (!task) return null;

    return prisma.task.delete({
      where: {
        id,
      },
    });
  }
}
