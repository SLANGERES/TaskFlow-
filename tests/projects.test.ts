import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app/app.js';
import prisma from '../src/infrastructure/database/prisma.js';
import jwt from 'jsonwebtoken';
import config from '../src/config/index.js';

describe('Projects Module Integration Tests', () => {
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

  it('should implement strict multi-tenant isolation and RBAC constraints', async () => {
    const app = await buildApp();

    // 1. Create Org A and User A (Admin)
    const orgAData = await registerUser(app, 'adminA@orga.com', 'Org A');
    const loginA = await loginUser(app, 'adminA@orga.com');
    const tokenA = loginA.accessToken;

    // 2. Create Org B and User B (Admin)
    const orgBData = await registerUser(app, 'adminB@orgb.com', 'Org B');
    const loginB = await loginUser(app, 'adminB@orgb.com');
    const tokenB = loginB.accessToken;

    // 3. Create a member user in Org A (Bob)
    // We register Bob as a new org, then we will manually adjust his membership in DB to be a Member in Org A for testing RBAC
    const bobRegister = await registerUser(app, 'bob@orga.com', 'Temp Org');
    // Change Bob to be a Member in Org A
    await prisma.$transaction([
      prisma.orgMember.deleteMany({ where: { userId: bobRegister.userId } }),
      prisma.orgMember.create({
        data: {
          organizationId: orgAData.organizationId,
          userId: bobRegister.userId,
          role: 'member',
        },
      }),
    ]);
    const loginBob = await loginUser(app, 'bob@orga.com');
    const tokenBob = loginBob.accessToken;

    // 4. Admin A creates a project in Org A
    const createProjectRes = await app.inject({
      method: 'POST',
      url: '/projects',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        name: 'Project Alpha',
        description: 'Internal project of Org A',
      },
    });
    expect(createProjectRes.statusCode).toBe(201);
    const projectA = JSON.parse(createProjectRes.body);
    expect(projectA.name).toBe('Project Alpha');
    expect(projectA.organizationId).toBe(orgAData.organizationId);

    // 5. Admin B tries to retrieve Project Alpha (cross-tenant access) -> 404
    const getProjectResB = await app.inject({
      method: 'GET',
      url: `/projects/${projectA.id}`,
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect(getProjectResB.statusCode).toBe(404); // Scoped retrieval fails!

    // 6. Member Bob tries to retrieve Project Alpha -> succeeds (200)
    const getProjectResBob = await app.inject({
      method: 'GET',
      url: `/projects/${projectA.id}`,
      headers: { authorization: `Bearer ${tokenBob}` },
    });
    expect(getProjectResBob.statusCode).toBe(200);

    // 7. Member Bob tries to delete Project Alpha (RBAC validation) -> 403
    const deleteProjectResBob = await app.inject({
      method: 'DELETE',
      url: `/projects/${projectA.id}`,
      headers: { authorization: `Bearer ${tokenBob}` },
    });
    expect(deleteProjectResBob.statusCode).toBe(403); // Forbidden!

    // 8. Admin A deletes Project Alpha -> succeeds (204)
    const deleteProjectResA = await app.inject({
      method: 'DELETE',
      url: `/projects/${projectA.id}`,
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect(deleteProjectResA.statusCode).toBe(204);
  });
});
