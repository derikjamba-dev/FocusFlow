import { Request, Response } from 'express';
import { projectService } from './project.service';

export class ProjectController {
  async list(_req: Request, res: Response) {
    const projects = await projectService.list();
    res.json({ data: projects });
  }

  async create(req: Request, res: Response) {
    const project = await projectService.create(req.body);
    res.status(201).json({ message: 'Project created successfully', data: project });
  }

  async update(req: Request, res: Response) {
    const project = await projectService.update(req.params.id, req.body);
    res.json({ message: 'Project updated successfully', data: project });
  }

  async delete(req: Request, res: Response) {
    await projectService.delete(req.params.id);
    res.json({ message: 'Project deleted successfully' });
  }
}

export const projectController = new ProjectController();
