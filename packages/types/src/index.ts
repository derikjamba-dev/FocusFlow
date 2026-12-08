import { z } from 'zod';

// ============================================
// PRIMITIVES
// ============================================

export const taskStatusSchema = z.enum(['ACTIVE', 'COMPLETED', 'DELETED']);
export const taskPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export const taskSortFieldSchema = z.enum([
  'createdAt',
  'updatedAt',
  'dueDate',
  'priority',
  'title',
  'completedAt',
]);

export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type TaskPriority = z.infer<typeof taskPrioritySchema>;
export type TaskSortField = z.infer<typeof taskSortFieldSchema>;

// ============================================
// TASK
// ============================================

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  dueDate: z.string().nullable(),
  priority: taskPrioritySchema,
  status: taskStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
  focusSessionsCount: z.number().int().nonnegative(),
});

export const taskSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: taskPrioritySchema,
});

export const createTaskBodySchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title is too long').trim(),
  dueDate: z.string().datetime().optional(),
  priority: taskPrioritySchema.default('MEDIUM'),
});

export const updateTaskBodySchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  dueDate: z.string().datetime().optional().nullable(),
  priority: taskPrioritySchema.optional(),
  status: z.enum(['ACTIVE', 'COMPLETED']).optional(),
});

export const taskQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  sortBy: taskSortFieldSchema.default('createdAt'),
});

export type Task = z.infer<typeof taskSchema>;
export type TaskSummary = z.infer<typeof taskSummarySchema>;
export type CreateTaskInput = z.input<typeof createTaskBodySchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskBodySchema>;
export type TaskQuery = z.infer<typeof taskQuerySchema>;
export type TaskQueryInput = z.input<typeof taskQuerySchema>;

// ============================================
// FOCUS SESSION
// ============================================

export const focusSessionSchema = z.object({
  id: z.string(),
  taskId: z.string().nullable(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  duration: z.number().int().nonnegative(),
  completed: z.boolean(),
  pausedAt: z.string().nullable(),
  lastResumedAt: z.string().nullable(),
  accumulatedSeconds: z.number().int().nonnegative(),
  task: taskSummarySchema.nullable().optional(),
});

export const startSessionBodySchema = z.object({
  taskId: z.string().cuid().optional(),
});

export const completeSessionBodySchema = z
  .object({
    completed: z.boolean().optional(),
  })
  .optional();

export const sessionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  taskId: z.string().cuid().optional(),
});

export type FocusSession = z.infer<typeof focusSessionSchema>;
export type StartSessionInput = z.infer<typeof startSessionBodySchema>;
export type CompleteSessionInput = z.input<typeof completeSessionBodySchema>;
export type SessionQuery = z.infer<typeof sessionQuerySchema>;
export type SessionQueryInput = z.input<typeof sessionQuerySchema>;

// ============================================
// PAGINATION / ENVELOPES
// ============================================

export const paginationMetaSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});

export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export function paginatedSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    data: z.array(item),
    meta: paginationMetaSchema,
  });
}

export const taskListResponseSchema = paginatedSchema(taskSchema);
export const sessionListResponseSchema = paginatedSchema(focusSessionSchema);

export type TaskListResponse = z.infer<typeof taskListResponseSchema>;
export type SessionListResponse = z.infer<typeof sessionListResponseSchema>;

// ============================================
// STATS
// ============================================

export const dailyStatSchema = z.object({
  id: z.string().optional(),
  date: z.string(),
  tasksCompleted: z.number().int().nonnegative(),
  focusSessions: z.number().int().nonnegative(),
  focusMinutes: z.number().int().nonnegative(),
  streakCount: z.number().int().nonnegative(),
});

export const weeklySummarySchema = z.object({
  totalTasksCompleted: z.number().int().nonnegative(),
  totalFocusSessions: z.number().int().nonnegative(),
  totalSessions: z.number().int().nonnegative(),
  totalFocusMinutes: z.number().int().nonnegative(),
  totalFocusHours: z.number().nonnegative(),
  averageTasksPerDay: z.number().nonnegative(),
  averageFocusMinutesPerDay: z.number().nonnegative(),
  days: z.array(dailyStatSchema),
  dailyBreakdown: z.array(dailyStatSchema),
});

export const monthlySummarySchema = z.object({
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  totalTasksCompleted: z.number().int().nonnegative(),
  totalFocusSessions: z.number().int().nonnegative(),
  totalSessions: z.number().int().nonnegative(),
  totalFocusMinutes: z.number().int().nonnegative(),
  totalFocusHours: z.number().nonnegative(),
  averageTasksPerDay: z.number().nonnegative(),
  averageFocusMinutesPerDay: z.number().nonnegative(),
  productiveDays: z.number().int().nonnegative(),
  priorityBreakdown: z.record(z.number().int().nonnegative()),
  days: z.array(dailyStatSchema),
  dailyBreakdown: z.array(dailyStatSchema),
});

export const streakSchema = z.object({
  streak: z.number().int().nonnegative(),
  bestStreak: z.number().int().nonnegative(),
});

export const dailyStatsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD').optional(),
});

export const monthlyStatsQuerySchema = z.object({
  year: z.coerce.number().int().min(1970).max(9999).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

export type DailyStat = z.infer<typeof dailyStatSchema>;
export type WeeklySummary = z.infer<typeof weeklySummarySchema>;
export type MonthlySummary = z.infer<typeof monthlySummarySchema>;
export type Streak = z.infer<typeof streakSchema>;

// ============================================
// REQUEST WRAPPERS (body / params / query)
// ============================================

export const idParamsSchema = z.object({ id: z.string().cuid() });

export const createTaskRequestSchema = z.object({ body: createTaskBodySchema });
export const updateTaskRequestSchema = z.object({
  params: idParamsSchema,
  body: updateTaskBodySchema,
});
export const idRequestSchema = z.object({ params: idParamsSchema });
export const taskQueryRequestSchema = z.object({ query: taskQuerySchema });

export const startSessionRequestSchema = z.object({ body: startSessionBodySchema });
export const completeSessionRequestSchema = z.object({
  params: idParamsSchema,
  body: completeSessionBodySchema,
});
export const sessionQueryRequestSchema = z.object({ query: sessionQuerySchema });

export const dailyStatsQueryRequestSchema = z.object({ query: dailyStatsQuerySchema });
export const monthlyStatsQueryRequestSchema = z.object({ query: monthlyStatsQuerySchema });
