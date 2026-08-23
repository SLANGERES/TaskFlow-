import { TaskAssignment } from '@prisma/client';
import prisma from '../../../infrastructure/database/prisma.js';

export class TaskAssignmentRepository {
  async findAssignment(taskId: string, userId: string, organizationId: string): Promise<TaskAssignment | null> {
    return prisma.taskAssignment.findUnique({
      where: {
        taskId_userId: {
          taskId,
          userId,
        },
      },
    });
  }

  async isMemberOfOrg(userId: string, organizationId: string): Promise<boolean> {
    const member = await prisma.orgMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId,
        },
      },
    });
    return !!member;
  }

  async assign(taskId: string, userId: string, organizationId: string): Promise<TaskAssignment> {
    return prisma.taskAssignment.create({
      data: {
        taskId,
        userId,
        organizationId,
      },
    });
  }

  async unassign(taskId: string, userId: string, organizationId: string): Promise<TaskAssignment | null> {
    const assignment = await this.findAssignment(taskId, userId, organizationId);
    if (!assignment) return null;

    return prisma.taskAssignment.delete({
      where: {
        taskId_userId: {
          taskId,
          userId,
        },
      },
    });
  }
}
