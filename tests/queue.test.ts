import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app/app.js';
import prisma from '../src/infrastructure/database/prisma.js';
import { Worker } from 'bullmq';
import redis from '../src/infrastructure/redis/redis.js';
import { OutboxRepository } from '../src/infrastructure/queue/outbox.repository.js';

describe('Task Assignment & Queue Integration Tests', () => {
  const registerUser = async (app: any, email: string, orgName: string) => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email,
        password: 'Password123!',
        organizationName: orgName,
      },
    });
    return JSON.parse(res.body);
  };

  const loginUser = async (app: any, email: string) => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {
        email,
        password: 'Password123!',
      },
    });
    return JSON.parse(res.body);
  };

  it('should validate assignment rules, create outbox job, and process via BullMQ worker', async () => {
    const app = await buildApp();
    const outboxRepository = new OutboxRepository();

    // 1. Register Admin A (Org A)
    const orgA = await registerUser(app, 'adminA@assign.com', 'Org A');
    const loginA = await loginUser(app, 'adminA@assign.com');
    const tokenA = loginA.accessToken;

    // 2. Register Admin B (Org B)
    const orgB = await registerUser(app, 'adminB@assign.com', 'Org B');
    const loginB = await loginUser(app, 'adminB@assign.com');
    const tokenB = loginB.accessToken;

    // 3. Register a memberBob inside Org A (Bob)
    const bobReg = await registerUser(app, 'bob@assign.com', 'Temp Org');
    await prisma.$transaction([
      prisma.orgMember.deleteMany({ where: { userId: bobReg.userId } }),
      prisma.orgMember.create({
        data: {
          organizationId: orgA.organizationId,
          userId: bobReg.userId,
          role: 'member',
        },
      }),
    ]);

    // 4. Create Project and Task in Org A
    const createProjectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { name: 'Assignment Project' },
    });
    const projectA = JSON.parse(createProjectRes.body);

    const createTaskRes = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        projectId: projectA.id,
        title: 'Perform queue tests',
      },
    });
    const taskA = JSON.parse(createTaskRes.body);

    // 5. Try to assign Admin B (Org B) to Task A (Org A) -> should fail (400 Bad Request)
    const badAssignRes = await app.inject({
      method: 'POST',
      url: `/tasks/${taskA.id}/assign`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { userId: orgB.userId },
    });
    expect(badAssignRes.statusCode).toBe(400);
    expect(JSON.parse(badAssignRes.body).error).toContain('does not belong');

    // 6. Assign Member Bob (Org A) to Task A -> should succeed
    const assignRes = await app.inject({
      method: 'POST',
      url: `/tasks/${taskA.id}/assign`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { userId: bobReg.userId },
    });
    expect(assignRes.statusCode).toBe(200);

    // 7. Verify outbox job entry exists in database
    const pendingJobs = await outboxRepository.findPending();
    expect(pendingJobs.length).toBeGreaterThanOrEqual(1);
    const targetJob = pendingJobs.find(
      (job) => (job.payload as any).taskId === taskA.id && (job.payload as any).userId === bobReg.userId
    );
    expect(targetJob).toBeDefined();
    expect(targetJob!.status).toBe('pending');

    // 8. Start a mock BullMQ worker to process this job
    let jobProcessed = false;
    const worker = new Worker(
      'notifications',
      async (job) => {
        const { outboxJobId, taskId, userId } = job.data;
        expect(taskId).toBe(taskA.id);
        expect(userId).toBe(bobReg.userId);

        // Update outbox state to completed
        await outboxRepository.updateJob(outboxJobId, { status: 'completed' });
        jobProcessed = true;
      },
      { connection: redis }
    );

    // Wait for the job to be picked up and processed (max 5 seconds)
    for (let i = 0; i < 50; i++) {
      if (jobProcessed) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    expect(jobProcessed).toBe(true);

    // Confirm that the database record is updated to completed
    const updatedJob = await outboxRepository.findById(targetJob!.id);
    expect(updatedJob!.status).toBe('completed');

    await worker.close();
  });
});
