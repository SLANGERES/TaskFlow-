import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app/app.js';
import prisma from '../src/infrastructure/database/prisma.js';

describe('Comments & Dashboard Integration Tests', () => {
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

  it('should post and get comments, and calculate dashboard metrics correctly', async () => {
    const app = await buildApp();

    // 1. Setup Org A and Org B
    const orgA = await registerUser(app, 'adminA@comments.com', 'Org A');
    const loginA = await loginUser(app, 'adminA@comments.com');
    const tokenA = loginA.accessToken;

    const orgB = await registerUser(app, 'adminB@comments.com', 'Org B');
    const loginB = await loginUser(app, 'adminB@comments.com');
    const tokenB = loginB.accessToken;

    // 2. Create Project and Task in Org A
    const projectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { name: 'Comment Project' },
    });
    const project = JSON.parse(projectRes.body);

    const taskRes = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        projectId: project.id,
        title: 'Task for Comments',
        status: 'todo',
        priority: 'medium',
      },
    });
    const task = JSON.parse(taskRes.body);

    // 3. Create Comment in Org A Task -> returns 201
    const createCommentRes = await app.inject({
      method: 'POST',
      url: `/tasks/${task.id}/comments`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { content: 'This is a test comment.' },
    });
    expect(createCommentRes.statusCode).toBe(201);
    const comment = JSON.parse(createCommentRes.body);
    expect(comment.content).toBe('This is a test comment.');
    expect(comment.userId).toBe(orgA.userId);

    // 4. Org B user tries to comment on Org A task -> 404 (isolation!)
    const badCommentRes = await app.inject({
      method: 'POST',
      url: `/tasks/${task.id}/comments`,
      headers: { authorization: `Bearer ${tokenB}` },
      payload: { content: 'Spam comment.' },
    });
    expect(badCommentRes.statusCode).toBe(404);

    // 5. List comments inside Org A
    const listCommentsRes = await app.inject({
      method: 'GET',
      url: `/tasks/${task.id}/comments`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(listCommentsRes.statusCode).toBe(200);
    const comments = JSON.parse(listCommentsRes.body);
    expect(comments).toHaveLength(1);
    expect(comments[0].content).toBe('This is a test comment.');

    // 6. Get dashboard summary for Org A
    const dashboardRes = await app.inject({
      method: 'GET',
      url: '/dashboard/summary',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(dashboardRes.statusCode).toBe(200);
    const summary = JSON.parse(dashboardRes.body);
    expect(summary.totalTasks).toBe(1);
    expect(summary.pendingTasks).toBe(1);
    expect(summary.completedTasks).toBe(0);
    expect(summary.byStatus.todo).toBe(1);
    expect(summary.byPriority.medium).toBe(1);
  });
});
