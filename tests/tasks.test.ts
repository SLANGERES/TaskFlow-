import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app/app.js';
import prisma from '../src/infrastructure/database/prisma.js';

describe('Tasks Module Integration Tests', () => {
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

  it('should create, list, filter, update and delete tasks with strict tenant isolation', async () => {
    const app = await buildApp();

    // 1. Setup Org A and Org B
    const orgA = await registerUser(app, 'adminA@tasks.com', 'Org A');
    const loginA = await loginUser(app, 'adminA@tasks.com');
    const tokenA = loginA.accessToken;

    const orgB = await registerUser(app, 'adminB@tasks.com', 'Org B');
    const loginB = await loginUser(app, 'adminB@tasks.com');
    const tokenB = loginB.accessToken;

    // 2. Create Project in Org A
    const createProjectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { name: 'Task Project' },
    });
    const projectA = JSON.parse(createProjectRes.body);

    // 3. Create Task in Project A
    const dueDateStr = new Date(Date.now() + 86400000).toISOString(); // tomorrow
    const createTaskRes = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        projectId: projectA.id,
        title: 'Complete backend tests',
        description: 'Verify all edge cases',
        status: 'todo',
        priority: 'high',
        dueDate: dueDateStr,
      },
    });
    expect(createTaskRes.statusCode).toBe(201);
    const taskA = JSON.parse(createTaskRes.body);
    expect(taskA.title).toBe('Complete backend tests');
    expect(taskA.organizationId).toBe(orgA.organizationId);

    // 4. Prevent creating task in Project A using Org B token (project boundary constraint)
    const createTaskResB = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${tokenB}` },
      payload: {
        projectId: projectA.id,
        title: 'Hack attempt',
      },
    });
    expect(createTaskResB.statusCode).toBe(400); // Fails project organization validation!

    // 5. Query Tasks listing and filtering in Org A
    const listRes = await app.inject({
      method: 'GET',
      url: '/tasks',
      headers: { authorization: `Bearer ${tokenA}` },
      query: { status: 'todo', priority: 'high' },
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = JSON.parse(listRes.body);
    expect(listBody.data).toHaveLength(1);
    expect(listBody.data[0].id).toBe(taskA.id);

    // 6. Org B lists tasks -> should get empty list (isolation check)
    const listResB = await app.inject({
      method: 'GET',
      url: '/tasks',
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(listResB.statusCode).toBe(200);
    expect(JSON.parse(listResB.body).data).toHaveLength(0);

    // 7. Update Task Status
    const updateRes = await app.inject({
      method: 'PUT',
      url: `/tasks/${taskA.id}`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        status: 'in_progress',
      },
    });
    expect(updateRes.statusCode).toBe(200);
    expect(JSON.parse(updateRes.body).status).toBe('in_progress');

    // 8. Org B cannot retrieve Org A's task directly
    const getResB = await app.inject({
      method: 'GET',
      url: `/tasks/${taskA.id}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(getResB.statusCode).toBe(404);

    // 9. Delete Task
    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/tasks/${taskA.id}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(deleteRes.statusCode).toBe(204);

    // 10. Verify task is gone
    const verifyRes = await app.inject({
      method: 'GET',
      url: `/tasks/${taskA.id}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(verifyRes.statusCode).toBe(404);
  });
});
