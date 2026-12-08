import { z } from 'zod';

export const startSessionSchema = z.object({
  body: z.object({
    taskId: z.string().cuid().optional(),
  }),
});

export const completeSessionSchema = z.object({
  params: z.object({
    id: z.string().cuid(),
  }),
  body: z
    .object({
      completed: z.boolean().optional(),
    })
    .optional(),
});

export const sessionIdSchema = z.object({
  params: z.object({
    id: z.string().cuid(),
  }),
});

export const sessionQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    taskId: z.string().cuid().optional(),
  }),
});
