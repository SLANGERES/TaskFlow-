import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app/app.js';
import prisma from '../src/infrastructure/database/prisma.js';

describe('Auth Module Integration Tests', () => {
  it('should successfully register a new user and organization', async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'test@example.com',
        password: 'Password123!',
        organizationName: 'Acme LLC',
      },
    });

    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body).toHaveProperty('userId');
    expect(body).toHaveProperty('organizationId');
    expect(body.email).toBe('test@example.com');
    expect(body.organizationName).toBe('Acme LLC');

    // Confirm DB record
    const user = await prisma.user.findUnique({
      where: { email: 'test@example.com' },
      include: { memberships: true },
    });
    expect(user).not.toBeNull();
    expect(user!.memberships).toHaveLength(1);
    expect(user!.memberships[0].role).toBe('org_admin');
  });

  it('should prevent registration with a duplicate email', async () => {
    const app = await buildApp();

    // First register
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'dup@example.com',
        password: 'Password123!',
        organizationName: 'Acme LLC',
      },
    });

    // Duplicate register
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'dup@example.com',
        password: 'DifferentPassword!',
        organizationName: 'Acme 2',
      },
    });

    expect(response.statusCode).toBe(409);
    const body = JSON.parse(response.body);
    expect(body.code).toBe('CONFLICT');
    expect(body.error).toBe('Email already in use');
  });

  it('should join an existing organization if organizationName matches', async () => {
    const app = await buildApp();

    // 1. First registration
    const res1 = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'user1@example.com',
        password: 'Password123!',
        organizationName: 'Google',
      },
    });
    expect(res1.statusCode).toBe(201);
    const body1 = JSON.parse(res1.body);

    // 2. Second registration with same organizationName
    const res2 = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'user2@example.com',
        password: 'Password123!',
        organizationName: 'Google',
      },
    });
    expect(res2.statusCode).toBe(201);
    const body2 = JSON.parse(res2.body);

    // Verify they belong to the same organization
    expect(body2.organizationId).toBe(body1.organizationId);

    // Verify roles in DB
    const user2 = await prisma.user.findUnique({
      where: { email: 'user2@example.com' },
      include: { memberships: true },
    });
    expect(user2!.memberships[0].role).toBe('member');
  });

  it('should log in a user with correct credentials and return tokens', async () => {
    const app = await buildApp();

    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'login@example.com',
        password: 'Password123!',
        organizationName: 'Acme LLC',
      },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {
        email: 'login@example.com',
        password: 'Password123!',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body).toHaveProperty('accessToken');
    expect(body).toHaveProperty('refreshToken');
    expect(body.user.email).toBe('login@example.com');
    expect(body.user.role).toBe('org_admin');
  });

  it('should reject login with incorrect credentials', async () => {
    const app = await buildApp();

    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'login2@example.com',
        password: 'Password123!',
        organizationName: 'Acme LLC',
      },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {
        email: 'login2@example.com',
        password: 'WrongPassword',
      },
    });

    expect(response.statusCode).toBe(401);
    const body = JSON.parse(response.body);
    expect(body.code).toBe('UNAUTHORIZED');
  });

  it('should support refresh token rotation and revoke entire family on reuse', async () => {
    const app = await buildApp();

    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        email: 'refresh@example.com',
        password: 'Password123!',
        organizationName: 'Acme LLC',
      },
    });

    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: {
        email: 'refresh@example.com',
        password: 'Password123!',
      },
    });

    const { refreshToken } = JSON.parse(loginRes.body);

    // Refresh once
    const refreshRes1 = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken },
    });

    expect(refreshRes1.statusCode).toBe(200);
    const body1 = JSON.parse(refreshRes1.body);
    expect(body1).toHaveProperty('accessToken');
    expect(body1).toHaveProperty('refreshToken');

    // Attempting to reuse the original refresh token (replay attack)
    const refreshRes2 = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken },
    });

    expect(refreshRes2.statusCode).toBe(403);
    const body2 = JSON.parse(refreshRes2.body);
    expect(body2.error).toContain('reuse detected');

    // Confirm that the second token in the chain has also been revoked as a consequence
    const refreshRes3 = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: body1.refreshToken },
    });

    expect(refreshRes3.statusCode).toBe(403); // Revoked!
  });
});
