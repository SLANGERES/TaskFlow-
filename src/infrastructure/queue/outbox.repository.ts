import { OutboxJob, Prisma } from '@prisma/client';
import prisma from '../database/prisma.js';

export class OutboxRepository {
  async createJob(
    jobType: string,
    payload: any,
    tx: Prisma.TransactionClient = prisma
  ): Promise<OutboxJob> {
    return tx.outboxJob.create({
      data: {
        jobType,
        payload,
        status: 'PENDING',
      },
    });
  }

  async findPending(limit = 50): Promise<OutboxJob[]> {
    return prisma.outboxJob.findMany({
      where: {
        status: {
          in: ['PENDING', 'pending'],
        },
      },
      take: limit,
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async updateJob(
    id: string,
    data: {
      status?: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'pending' | 'processing' | 'completed' | 'failed';
      attempts?: number;
      errorMessage?: string | null;
    }
  ): Promise<OutboxJob> {
    return prisma.outboxJob.update({
      where: { id },
      data,
    });
  }

  async findById(id: string): Promise<OutboxJob | null> {
    return prisma.outboxJob.findUnique({
      where: { id },
    });
  }
}
