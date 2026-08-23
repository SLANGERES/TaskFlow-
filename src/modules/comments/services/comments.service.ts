import { Comment } from '@prisma/client';
import { CommentRepository } from '../repositories/comments.repository.js';
import { CreateCommentInput } from '../schemas/comments.schemas.js';
import { NotFoundError } from '../../../common/errors/custom-errors.js';
import { TenantContext } from '../../auth/types/index.js';
import prisma from '../../../infrastructure/database/prisma.js';

export class CommentService {
  constructor(private readonly commentRepository: CommentRepository) {}

  async createComment(taskId: string, input: CreateCommentInput, context: TenantContext): Promise<Comment> {
    // 1. Verify task belongs to organization
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        organizationId: context.organizationId,
      },
    });

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    return this.commentRepository.create({
      taskId,
      userId: context.userId,
      organizationId: context.organizationId,
      content: input.content,
    });
  }

  async listComments(taskId: string, context: TenantContext): Promise<Comment[]> {
    // 1. Verify task belongs to organization
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        organizationId: context.organizationId,
      },
    });

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    return this.commentRepository.findAll(taskId, context.organizationId);
  }
}
