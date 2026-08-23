import { Project } from '@prisma/client';
import { ProjectRepository } from '../repositories/projects.repository.js';
import { CreateProjectInput, UpdateProjectInput } from '../schemas/projects.schemas.js';
import { NotFoundError, ForbiddenError } from '../../../common/errors/custom-errors.js';
import { TenantContext } from '../../auth/types/index.js';

export class ProjectService {
  constructor(private readonly projectRepository: ProjectRepository) {}

  async createProject(input: CreateProjectInput, context: TenantContext): Promise<Project> {
    return this.projectRepository.create({
      ...input,
      organizationId: context.organizationId,
    });
  }

  async getProject(id: string, context: TenantContext): Promise<Project> {
    const project = await this.projectRepository.findById(id, context.organizationId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    return project;
  }

  async listProjects(
    context: TenantContext,
    params: { limit?: number; offset?: number } = {}
  ): Promise<{ data: Project[]; total: number; limit: number; offset: number }> {
    const limit = params.limit ?? 20;
    const offset = params.offset ?? 0;

    const [data, total] = await Promise.all([
      this.projectRepository.findAll(context.organizationId, limit, offset),
      this.projectRepository.count(context.organizationId),
    ]);

    return {
      data,
      total,
      limit,
      offset,
    };
  }

  async updateProject(id: string, input: UpdateProjectInput, context: TenantContext): Promise<Project> {
    const project = await this.projectRepository.update(id, context.organizationId, input);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    return project;
  }

  async deleteProject(id: string, context: TenantContext): Promise<void> {
    if (context.role !== 'org_admin') {
      throw new ForbiddenError('Only organization admins can delete projects');
    }

    const project = await this.projectRepository.delete(id, context.organizationId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
  }
}
