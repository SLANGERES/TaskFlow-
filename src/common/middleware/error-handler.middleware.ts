import { FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from '../errors/custom-errors.js';

export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  // Log the error
  request.log.error(error);

  // AppError (Custom errors like NotFound, BadRequest, etc.)
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      error: error.message,
      code: error.errorCode,
      details: error.details,
    });
  }

  // Zod Validation Errors
  if (error instanceof ZodError) {
    const details = error.errors.map((err) => ({
      path: err.path.join('.'),
      message: err.message,
    }));
    return reply.status(400).send({
      error: 'Validation failed',
      code: 'VALIDATION_FAILED',
      details,
    });
  }

  // Fastify/Prisma specific errors (e.g. unique constraint or database lookup failures)
  // Let's check for standard Prisma codes
  if ((error as any).code === 'P2002') {
    return reply.status(409).send({
      error: 'Unique constraint violation',
      code: 'CONFLICT',
      details: { target: (error as any).meta?.target },
    });
  }

  if ((error as any).code === 'P2025') {
    return reply.status(404).send({
      error: 'Record not found',
      code: 'NOT_FOUND',
      details: {},
    });
  }

  // Fallback for standard Fastify errors
  if (error.statusCode && error.statusCode < 500) {
    return reply.status(error.statusCode).send({
      error: error.message,
      code: error.code || 'BAD_REQUEST',
      details: {},
    });
  }

  // General server errors (Internal Server Error)
  const isProduction = process.env.NODE_ENV === 'production';
  return reply.status(500).send({
    error: 'An unexpected internal server error occurred',
    code: 'INTERNAL_SERVER_ERROR',
    details: isProduction ? {} : { originalError: error.message },
  });
}
