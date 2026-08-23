import { OutboxRepository } from './outbox.repository.js';
import { enqueueNotificationJob } from './bullmq.js';

const outboxRepository = new OutboxRepository();

export function startOutboxPoller(intervalMs = 5000) {
  let isRunning = false;

  const poll = async () => {
    if (isRunning) return;
    isRunning = true;

    try {
      const pendingJobs = await outboxRepository.findPending(50);
      for (const job of pendingJobs) {
        try {
          // Immediately update status to PROCESSING to prevent other poller cycles from processing this job
          await outboxRepository.updateJob(job.id, { status: 'PROCESSING' });
          
          const success = await enqueueNotificationJob(job.id, job.jobType, job.payload);
          if (!success) {
            // Revert back to PENDING so it can be retried
            await outboxRepository.updateJob(job.id, { status: 'PENDING' });
          }
        } catch (jobErr) {
          console.error(`Failed to process outbox job ${job.id}:`, jobErr);
          // Try to revert status to PENDING on error
          try {
            await outboxRepository.updateJob(job.id, { status: 'PENDING' });
          } catch (revertErr) {
            console.error(`Failed to revert outbox job ${job.id} status to PENDING:`, revertErr);
          }
        }
      }
    } catch (err) {
      console.error('Error running transactional outbox poller:', err);
    } finally {
      isRunning = false;
    }
  };

  const interval = setInterval(poll, intervalMs);

  return () => clearInterval(interval);
}
