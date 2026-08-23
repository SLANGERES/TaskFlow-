import { FastifyRequest, FastifyReply } from 'fastify';
import { CommentService } from '../services/comments.service.js';
import { createCommentSchema } from '../schemas/comments.schemas.js';
import { z } from 'zod';

const paramsSchema = z.object({
  taskId: z.string().uuid('Invalid task ID format'),
});

export class CommentController {
  constructor(private readonly commentService: CommentService) {}

  create = async (request: FastifyRequest, reply: FastifyReply) => {
    const { taskId } = paramsSchema.parse(request.params);
    const input = createCommentSchema.parse(request.body);
    const context = request.tenantContext!;
    
    const comment = await this.commentService.createComment(taskId, input, context);
    return reply.status(201).send(comment);
  };

  list = async (request: FastifyRequest, reply: FastifyReply) => {
    const { taskId } = paramsSchema.parse(request.params);
    const context = request.tenantContext!;

    const comments = await this.commentService.listComments(taskId, context);
    return reply.send(comments);
  };
}
