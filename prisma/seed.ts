import { PrismaClient, Role, Status, Priority } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seeding database...');

  // Clean database
  await prisma.comment.deleteMany();
  await prisma.taskAssignment.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.orgMember.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  console.log('Database cleaned.');

  // Create Organizations
  const acme = await prisma.organization.create({
    data: { name: 'Acme Corp' },
  });
  const globex = await prisma.organization.create({
    data: { name: 'Globex Corp' },
  });

  // Hash passwords
  const passwordHash = await bcrypt.hash('Password123!', 12);

  // Create Users
  const alice = await prisma.user.create({
    data: { email: 'alice@acme.com', passwordHash },
  });
  const bob = await prisma.user.create({
    data: { email: 'bob@acme.com', passwordHash },
  });
  const charlie = await prisma.user.create({
    data: { email: 'charlie@acme.com', passwordHash },
  });
  const david = await prisma.user.create({
    data: { email: 'david@globex.com', passwordHash },
  });
  const eva = await prisma.user.create({
    data: { email: 'eva@globex.com', passwordHash },
  });

  // Assign memberships
  await prisma.orgMember.createMany({
    data: [
      { organizationId: acme.id, userId: alice.id, role: Role.org_admin },
      { organizationId: acme.id, userId: bob.id, role: Role.member },
      { organizationId: acme.id, userId: charlie.id, role: Role.member },
      { organizationId: globex.id, userId: david.id, role: Role.org_admin },
      { organizationId: globex.id, userId: eva.id, role: Role.member },
    ],
  });

  console.log('Organizations and Users seeded.');

  // Create Projects
  const acmeWeb = await prisma.project.create({
    data: { organizationId: acme.id, name: 'Acme Website Redesign', description: 'Redesigning the core customer website' },
  });
  const acmeAPI = await prisma.project.create({
    data: { organizationId: acme.id, name: 'Acme REST API v2', description: 'Upgrading backend APIs' },
  });
  const globexERP = await prisma.project.create({
    data: { organizationId: globex.id, name: 'Globex ERP System', description: 'Internal Enterprise Resource Planning software' },
  });

  console.log('Projects seeded.');

  // Create Tasks for Acme Web
  const task1 = await prisma.task.create({
    data: {
      organizationId: acme.id,
      projectId: acmeWeb.id,
      title: 'Design mockup for landing page',
      description: 'Create high-fidelity Figma mockups',
      status: Status.done,
      priority: Priority.high,
      dueDate: new Date(Date.now() + 86400000 * 2), // 2 days from now
    },
  });

  const task2 = await prisma.task.create({
    data: {
      organizationId: acme.id,
      projectId: acmeWeb.id,
      title: 'Implement header navigation',
      description: 'Build responsive header menu using CSS and JS',
      status: Status.in_progress,
      priority: Priority.medium,
      dueDate: new Date(Date.now() + 86400000 * 5),
    },
  });

  const task3 = await prisma.task.create({
    data: {
      organizationId: acme.id,
      projectId: acmeWeb.id,
      title: 'SEO Audit',
      description: 'Analyze meta tags, headings and speed metrics',
      status: Status.todo,
      priority: Priority.low,
      dueDate: new Date(Date.now() + 86400000 * 10),
    },
  });

  // Create Tasks for Acme API
  const task4 = await prisma.task.create({
    data: {
      organizationId: acme.id,
      projectId: acmeAPI.id,
      title: 'Auth Middleware Implementation',
      description: 'Set up Fastify JWT verification and tenant context resolution',
      status: Status.in_progress,
      priority: Priority.urgent,
      dueDate: new Date(Date.now() + 86400000 * 1),
    },
  });

  const task5 = await prisma.task.create({
    data: {
      organizationId: acme.id,
      projectId: acmeAPI.id,
      title: 'Setup Redis and BullMQ Outbox',
      description: 'Implement job outbox pattern for asynchronous email worker',
      status: Status.todo,
      priority: Priority.high,
      dueDate: new Date(Date.now() + 86400000 * 4),
    },
  });

  const task6 = await prisma.task.create({
    data: {
      organizationId: acme.id,
      projectId: acmeAPI.id,
      title: 'API Rate Limiting',
      description: 'Configure @fastify/rate-limit for security endpoints',
      status: Status.done,
      priority: Priority.medium,
    },
  });

  // Create Tasks for Globex ERP
  const task7 = await prisma.task.create({
    data: {
      organizationId: globex.id,
      projectId: globexERP.id,
      title: 'Database Schema Modeling',
      description: 'Define relational models for inventory and invoicing',
      status: Status.done,
      priority: Priority.high,
      dueDate: new Date(Date.now() + 86400000 * 3),
    },
  });

  const task8 = await prisma.task.create({
    data: {
      organizationId: globex.id,
      projectId: globexERP.id,
      title: 'Invoice Generation Service',
      description: 'Create backend script to export PDF invoices',
      status: Status.review,
      priority: Priority.medium,
      dueDate: new Date(Date.now() + 86400000 * 7),
    },
  });

  const task9 = await prisma.task.create({
    data: {
      organizationId: globex.id,
      projectId: globexERP.id,
      title: 'SAML SSO Integration',
      description: 'Integrate Okta SSO for enterprise login',
      status: Status.todo,
      priority: Priority.urgent,
      dueDate: new Date(Date.now() + 86400000 * 12),
    },
  });

  const task10 = await prisma.task.create({
    data: {
      organizationId: globex.id,
      projectId: globexERP.id,
      title: 'Reporting Dashboard Export',
      description: 'Build CSV export feature for manager summaries',
      status: Status.todo,
      priority: Priority.low,
    },
  });

  const task11 = await prisma.task.create({
    data: {
      organizationId: globex.id,
      projectId: globexERP.id,
      title: 'Dockerize Environment',
      description: 'Write Dockerfile and compose script for API + Worker + DB + Redis',
      status: Status.done,
      priority: Priority.medium,
    },
  });

  console.log('Tasks seeded.');

  // Create Task Assignments (ensure user belongs to task\'s organization)
  await prisma.taskAssignment.createMany({
    data: [
      { taskId: task1.id, userId: bob.id, organizationId: acme.id },
      { taskId: task2.id, userId: charlie.id, organizationId: acme.id },
      { taskId: task4.id, userId: alice.id, organizationId: acme.id },
      { taskId: task7.id, userId: eva.id, organizationId: globex.id },
      { taskId: task8.id, userId: david.id, organizationId: globex.id },
    ],
  });

  console.log('Task assignments seeded.');

  // Create Comments
  await prisma.comment.createMany({
    data: [
      { taskId: task1.id, userId: alice.id, organizationId: acme.id, content: 'Mockups look great, ready to be built!' },
      { taskId: task2.id, userId: bob.id, organizationId: acme.id, content: 'Starting on the mobile layout navigation soon.' },
      { taskId: task4.id, userId: charlie.id, organizationId: acme.id, content: 'Ensure tenant isolation is fully unit-tested.' },
      { taskId: task7.id, userId: david.id, organizationId: globex.id, content: 'Make sure we use composite indexes for compound queries.' },
    ],
  });

  console.log('Comments seeded.');
  console.log('Database Seeding finished successfully!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
