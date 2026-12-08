import { z } from 'zod';

const taskStatus = z.enum(['ACTIVE', 'COMPLETED', 'DELETED']);
const taskPriority = z.enum(['LOW', 'MEDIUM', 'HIGH']);

export const createTaskSchema = z.object({
  body: z.object({
    title: z
      .string()
      .min(1, 'Title is required')
      .max(200, 'Title is too long')
      .trim(),
    dueDate: z.string().datetime().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
  }),
});

export const updateTaskSchema = z.object({
  params: z.object({
    id: z.string().cuid(),
  }),
  body: z.object({
    title: z.string().min(1).max(200).trim().optional(),
    dueDate: z.string().datetime().optional().nullable(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
    status: z.enum(['ACTIVE', 'COMPLETED']).optional(),
  }),
});

export const taskIdSchema = z.object({
  params: z.object({
    id: z.string().cuid(),
  }),
});

/**
 * Query validation is what prevents `limit=abc` becoming `NaN` and
 * `sortBy` injecting arbitrary Prisma paths.
 */
export const taskQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: taskStatus.optional(),
    priority: taskPriority.optional(),
    sortBy: z
      .enum(['createdAt', 'updatedAt', 'dueDate', 'priority', 'title', 'completedAt'])
      .default('createdAt'),
  }),
});
