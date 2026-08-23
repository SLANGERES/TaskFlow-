import { Worker, Job } from 'bullmq';
import redis from './infrastructure/redis/redis.js';
import prisma from './infrastructure/database/prisma.js';
import { OutboxRepository } from './infrastructure/queue/outbox.repository.js';
import { startOutboxPoller } from './infrastructure/queue/outbox-poller.js';
import { sendEmail } from './infrastructure/mail/mailer.js';

const outboxRepository = new OutboxRepository();

console.log('BullMQ Worker starting...');

// Start the outbox poller as a background thread/interval to rescue stuck jobs
const stopPoller = startOutboxPoller(5000);

const worker = new Worker(
  'notifications',
  async (job: Job) => {
    const { outboxJobId, taskId, userId, organizationId } = job.data;
    console.log(`[Worker] Processing job ${job.id} of type ${job.name} (Outbox ID: ${outboxJobId})`);

    await outboxRepository.updateJob(outboxJobId, { 
      status: 'PROCESSING', 
      attempts: job.attemptsMade 
    });

    // 2. Process job type
    if (job.name === 'TASK_ASSIGNED_NOTIFICATION') {
      const [user, task] = await Promise.all([
        prisma.user.findUnique({ where: { id: userId } }),
        prisma.task.findFirst({ where: { id: taskId, organizationId } }),
      ]);

      if (!user || !task) {
        throw new Error(`Invalid assignment context: user or task not found. User: ${userId}, Task: ${taskId}`);
      }

      // Send email via NodeMailer SMTP
      await sendEmail({
        to: user.email,
        subject: `Task Assigned: ${task.title}`,
        text: `Hello,\n\nYou have been assigned to task "${task.title}".\n\nBest,\nTaskFlow Team`,
        html: `<p>Hello,</p><p>You have been assigned to task "<strong>${task.title}</strong>".</p><p>Best,<br>TaskFlow Team</p>`,
      });
    } else {
      throw new Error(`Unknown job type: ${job.name}`);
    }

    // 3. Mark outbox job as completed
    await outboxRepository.updateJob(outboxJobId, { status: 'COMPLETED' });
  },
  {
    connection: redis,
    concurrency: 2,
    limiter: {
      max: 50,
      duration: 60000,
    },
  }
);

worker.on('failed', async (job, err) => {
  if (!job) return;
  const { outboxJobId } = job.data;
  console.error(`❌ [Worker] Job ${job.id} failed: ${err.message}`);

  const maxAttempts = job.opts.attempts || 3;
  if (job.attemptsMade >= maxAttempts) {
    console.error(`💀 [Worker] Job ${job.id} exhausted all ${maxAttempts} retries. Marking Outbox record as failed.`);
    await outboxRepository.updateJob(outboxJobId, {
      status: 'FAILED',
      errorMessage: err.message,
      attempts: job.attemptsMade,
    });
  } else {
    // Record error but keep as PENDING/PROCESSING in outbox so we track details
    await outboxRepository.updateJob(outboxJobId, {
      attempts: job.attemptsMade,
      errorMessage: `Attempt ${job.attemptsMade} failed: ${err.message}`,
    });
  }
});

worker.on('completed', (job) => {
  console.log(`✅ [Worker] Job ${job.id} completed successfully`);
});

process.on('SIGTERM', async () => {
  console.log('Gracefully shutting down worker...');
  stopPoller();
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
});
