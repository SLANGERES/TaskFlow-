import { Comment } from '@prisma/client';
import prisma from '../../../infrastructure/database/prisma.js';

export class CommentRepository {
  async create(data: {
    taskId: string;
    userId: string;
    organizationId: string;
    content: string;
  }): Promise<Comment> {
    return prisma.comment.create({
      data,
    });
  }

  async findAll(taskId: string, organizationId: string): Promise<Comment[]> {
    return prisma.comment.findMany({
      where: {
        taskId,
        organizationId,
      },
      orderBy: {
        createdAt: 'asc',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });
  }
}
