import { Project } from '@prisma/client';
import prisma from '../../../infrastructure/database/prisma.js';

export class ProjectRepository {
  async create(data: { name: string; description?: string; organizationId: string }): Promise<Project> {
    return prisma.project.create({
      data,
    });
  }

  async findById(id: string, organizationId: string): Promise<Project | null> {
    return prisma.project.findFirst({
      where: {
        id,
        organizationId,
      },
    });
  }

  async findAll(organizationId: string, limit = 20, offset = 0): Promise<Project[]> {
    return prisma.project.findMany({
      where: {
        organizationId,
      },
      take: limit,
      skip: offset,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async count(organizationId: string): Promise<number> {
    return prisma.project.count({
      where: {
        organizationId,
      },
    });
  }

  async update(id: string, organizationId: string, data: Partial<Project>): Promise<Project | null> {
    // We check if the record exists first inside the tenant to prevent updates on other tenants
    const project = await this.findById(id, organizationId);
    if (!project) return null;

    return prisma.project.update({
      where: {
        id,
      },
      data,
    });
  }

  async delete(id: string, organizationId: string): Promise<Project | null> {
    const project = await this.findById(id, organizationId);
    if (!project) return null;

    return prisma.project.delete({
      where: {
        id,
      },
    });
  }
}
