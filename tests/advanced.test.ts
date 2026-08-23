import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app/app.js';
import prisma from '../src/infrastructure/database/prisma.js';
import jwt from 'jsonwebtoken';
import config from '../src/config/index.js';

describe('Advanced Features (Soft Delete, Search, Bulk, Logout All)', () => {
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

  it('should support soft delete for projects and tasks', async () => {
    const app = await buildApp();
    const admin = await registerUser(app, 'admin_soft@test.com', 'Soft Delete Org');
    const login = await loginUser(app, 'admin_soft@test.com');
    const token = login.accessToken;

    // 1. Create a Project
    const createProjectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Test Project' },
    });
    const project = JSON.parse(createProjectRes.body);

    // 2. Create a Task
    const createTaskRes = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
      payload: { projectId: project.id, title: 'Test Task' },
    });
    const task = JSON.parse(createTaskRes.body);

    // Verify task exists
    let listTasksRes = await app.inject({
      method: 'GET',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(JSON.parse(listTasksRes.body).data.length).toBe(1);

    // 3. Delete Task (should soft delete)
    await app.inject({
      method: 'DELETE',
      url: `/tasks/${task.id}`,
      headers: { authorization: `Bearer ${token}` },
    });

    // Verify task is not returned in API
    listTasksRes = await app.inject({
      method: 'GET',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(JSON.parse(listTasksRes.body).data.length).toBe(0);

    // But exists in database with deletedAt set
    const dbTask = await prisma.task.findUnique({
      where: { id: task.id },
    });
    expect(dbTask).not.toBeNull();
    expect(dbTask!.deletedAt).not.toBeNull();

    // 4. Delete Project (should soft delete)
    await app.inject({
      method: 'DELETE',
      url: `/projects/${project.id}`,
      headers: { authorization: `Bearer ${token}` },
    });

    // Verify project is not returned in API
    const listProjectsRes = await app.inject({
      method: 'GET',
      url: '/projects',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(JSON.parse(listProjectsRes.body).data.length).toBe(0);

    const dbProject = await prisma.project.findUnique({
      where: { id: project.id },
    });
    expect(dbProject).not.toBeNull();
    expect(dbProject!.deletedAt).not.toBeNull();
  });

  it('should support PostgreSQL full-text search', async () => {
    const app = await buildApp();
    const admin = await registerUser(app, 'admin_search@test.com', 'Search Org');
    const login = await loginUser(app, 'admin_search@test.com');
    const token = login.accessToken;

    const createProjectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Search Project' },
    });
    const project = JSON.parse(createProjectRes.body);

    // Create tasks with specific keywords
    await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
      payload: { projectId: project.id, title: 'Deploy Kubernetes Cluster', description: 'Setup k8s on cloud' },
    });

    await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
      payload: { projectId: project.id, title: 'Configure Database Backup', description: 'Setup daily cron job' },
    });

    // Search for 'Kubernetes'
    let searchRes = await app.inject({
      method: 'GET',
      url: '/tasks?q=Kubernetes',
      headers: { authorization: `Bearer ${token}` },
    });
    let data = JSON.parse(searchRes.body).data;
    expect(data.length).toBe(1);
    expect(data[0].title).toContain('Kubernetes');

    // Search for 'daily' (matches description)
    searchRes = await app.inject({
      method: 'GET',
      url: '/tasks?q=daily',
      headers: { authorization: `Bearer ${token}` },
    });
    data = JSON.parse(searchRes.body).data;
    expect(data.length).toBe(1);
    expect(data[0].title).toContain('Database');
  });

  it('should support bulk status update', async () => {
    const app = await buildApp();
    const admin = await registerUser(app, 'admin_bulk@test.com', 'Bulk Org');
    const login = await loginUser(app, 'admin_bulk@test.com');
    const token = login.accessToken;

    const createProjectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Bulk Project' },
    });
    const project = JSON.parse(createProjectRes.body);

    const task1 = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
      payload: { projectId: project.id, title: 'Task 1' },
    });
    const t1 = JSON.parse(task1.body);

    const task2 = await app.inject({
      method: 'POST',
      url: '/tasks',
      headers: { authorization: `Bearer ${token}` },
      payload: { projectId: project.id, title: 'Task 2' },
    });
    const t2 = JSON.parse(task2.body);

    // Perform bulk update to in_progress
    const bulkRes = await app.inject({
      method: 'PATCH',
      url: '/tasks/bulk-status',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        taskIds: [t1.id, t2.id],
        status: 'in_progress',
      },
    });

    expect(bulkRes.statusCode).toBe(200);
    expect(JSON.parse(bulkRes.body).count).toBe(2);

    // Verify task status
    const dbTask1 = await prisma.task.findUnique({ where: { id: t1.id } });
    expect(dbTask1!.status).toBe('in_progress');
  });

  it('should support logout all devices', async () => {
    const app = await buildApp();
    const admin = await registerUser(app, 'admin_logout@test.com', 'Logout Org');
    
    // Simulate logging in twice (e.g. on two devices)
    const login1 = await loginUser(app, 'admin_logout@test.com');
    const login2 = await loginUser(app, 'admin_logout@test.com');

    const token1 = login1.accessToken;
    
    // Verify we have active refresh tokens
    let tokens = await prisma.refreshToken.findMany({
      where: { userId: admin.userId, revoked: false },
    });
    expect(tokens.length).toBeGreaterThanOrEqual(2);

    // Call logout-all with token1
    const logoutAllRes = await app.inject({
      method: 'POST',
      url: '/auth/logout-all',
      headers: { authorization: `Bearer ${token1}` },
    });
    expect(logoutAllRes.statusCode).toBe(200);

    // Verify all refresh tokens are revoked
    tokens = await prisma.refreshToken.findMany({
      where: { userId: admin.userId, revoked: false },
    });
    expect(tokens.length).toBe(0);
  });
});
