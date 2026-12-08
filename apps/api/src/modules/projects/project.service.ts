import { prisma } from '@/shared/database/prisma';
import { ConflictError, NotFoundError } from '@/shared/utils/errors';

export class ProjectService {
  async list() {
    const projects = await prisma.project.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { tasks: { where: { status: { not: 'DELETED' } } } },
        },
      },
    });

    return projects.map((project) => ({
      id: project.id,
      name: project.name,
      color: project.color,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      taskCount: project._count.tasks,
    }));
  }

  async create(data: { id?: string; name: string; color?: string }) {
    // Client-generated UUID: a replayed create returns the existing project.
    if (data.id) {
      const byId = await prisma.project.findUnique({ where: { id: data.id } });
      if (byId) {
        return byId;
      }
    }

    const existing = await prisma.project.findUnique({ where: { name: data.name } });
    if (existing) {
      throw new ConflictError('A project with this name already exists');
    }

    return prisma.project.create({
      data: {
        id: data.id,
        name: data.name,
        color: data.color,
      },
    });
  }

  async update(id: string, data: { name?: string; color?: string }) {
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    if (data.name && data.name !== project.name) {
      const existing = await prisma.project.findUnique({ where: { name: data.name } });
      if (existing) {
        throw new ConflictError('A project with this name already exists');
      }
    }

    return prisma.project.update({ where: { id }, data });
  }

  async delete(id: string) {
    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) {
      throw new NotFoundError('Project not found');
    }

    // Tasks keep existing; the relation is set to null.
    await prisma.project.delete({ where: { id } });
  }
}

export const projectService = new ProjectService();
