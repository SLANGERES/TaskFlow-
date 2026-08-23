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
        await enqueueNotificationJob(job.id, job.jobType, job.payload);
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
