import { beforeEach, afterAll } from 'vitest';
import prisma from '../src/infrastructure/database/prisma.js';

beforeEach(async () => {
  // Clear tables in reverse dependency order
  await prisma.comment.deleteMany();
  await prisma.taskAssignment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.orgMember.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});
