import { Queue } from 'bullmq';
import redis from '../redis/redis.js';

export const notificationQueue = new Queue('notifications', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000, // 1s, 2s, 4s backoff
    },
    removeOnComplete: true,
    removeOnFail: false, // Keep failed jobs for inspection or dead-letter queuing
  },
});

export async function enqueueNotificationJob(outboxJobId: string, jobType: string, payload: any): Promise<boolean> {
  try {
    await notificationQueue.add(
      jobType,
      { outboxJobId, ...payload },
      { jobId: outboxJobId } // Idempotency: prevents duplicate enqueuing
    );
    return true;
  } catch (err) {
    console.error(`Failed to enqueue job to BullMQ for outboxJobId: ${outboxJobId}`, err);
    // Note: If BullMQ enqueuing fails, the periodic poller will pick up the PENDING outbox job and retry it.
    return false;
  }
}
