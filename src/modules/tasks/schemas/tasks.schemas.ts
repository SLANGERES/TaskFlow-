import { z } from 'zod';
import { Status, Priority } from '@prisma/client';

export const createTaskSchema = z.object({
  projectId: z.string().uuid('Invalid project ID format'),
  title: z.string().min(2, 'Task title must be at least 2 characters long'),
  description: z.string().optional(),
  status: z.nativeEnum(Status).default(Status.todo),
  priority: z.nativeEnum(Priority).default(Priority.medium),
  dueDate: z.string().datetime({ message: 'dueDate must be a valid ISO datetime string' }).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(2, 'Task title must be at least 2 characters long').optional(),
  description: z.string().optional(),
  status: z.nativeEnum(Status).optional(),
  priority: z.nativeEnum(Priority).optional(),
  dueDate: z.string().datetime({ message: 'dueDate must be a valid ISO datetime string' }).nullable().optional(),
});

export const assignTaskSchema = z.object({
  userId: z.string().uuid('Invalid user ID format'),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type AssignTaskInput = z.infer<typeof assignTaskSchema>;
