import { z } from 'zod';

// Server IDs are cuids, but offline-created tasks use client-generated UUIDs.
// Accept both everywhere an ID crosses the API boundary.
export const identifierSchema = z.string().min(1).max(64);

// ============================================
// AUTH
// ============================================

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128);

export const registerBodySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: emailSchema,
  password: passwordSchema,
  /** Bootstrap token for the first account, invite code afterwards. */
  accessCode: z.string().min(1).max(200),
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export const updateProfileBodySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
});

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  createdAt: z.string(),
});

export const authResponseSchema = z.object({
  user: userSchema,
  token: z.string(),
  expiresAt: z.string(),
});

export type AuthUser = z.infer<typeof userSchema>;
export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordBodySchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileBodySchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;

// ============================================
// PRIMITIVES
// ============================================

export const taskStatusSchema = z.enum(['ACTIVE', 'COMPLETED', 'DELETED']);
export const taskPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export const recurrenceSchema = z.enum(['NONE', 'DAILY', 'WEEKLY', 'MONTHLY']);
export const taskSortFieldSchema = z.enum([
  'createdAt',
  'updatedAt',
  'dueDate',
  'priority',
  'title',
  'completedAt',
  'sortOrder',
]);

export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type TaskPriority = z.infer<typeof taskPrioritySchema>;
export type Recurrence = z.infer<typeof recurrenceSchema>;
export type TaskSortField = z.infer<typeof taskSortFieldSchema>;

// ============================================
// PROJECT
// ============================================

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  taskCount: z.number().int().nonnegative().optional(),
});

export const createProjectBodySchema = z.object({
  /** Optional client-generated UUID so offline-created projects keep their ID. */
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(60).trim(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'color must be a hex value')
    .optional(),
});

export const updateProjectBodySchema = z.object({
  name: z.string().min(1).max(60).trim().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'color must be a hex value')
    .optional(),
});

export type Project = z.infer<typeof projectSchema>;
export type CreateProjectInput = z.infer<typeof createProjectBodySchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectBodySchema>;

// ============================================
// TASK
// ============================================

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable().optional(),
  dueDate: z.string().nullable(),
  priority: taskPrioritySchema,
  status: taskStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
  focusSessionsCount: z.number().int().nonnegative(),
  tags: z.array(z.string()).optional(),
  sortOrder: z.number().int().optional(),
  recurrence: recurrenceSchema.optional(),
  projectId: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  project: projectSchema.partial().nullable().optional(),
  subtasks: z.array(z.object({
    id: z.string(),
    title: z.string(),
    status: taskStatusSchema,
  })).optional(),
});

export const taskSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: taskPrioritySchema,
});

const tagsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(10, 'A task can have at most 10 tags');

export const createTaskBodySchema = z.object({
  /** Optional client-generated UUID so offline-created tasks keep their ID. */
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required').max(200, 'Title is too long').trim(),
  description: z.string().max(4000).optional(),
  dueDate: z.string().datetime().optional(),
  priority: taskPrioritySchema.default('MEDIUM'),
  tags: tagsSchema.optional(),
  projectId: identifierSchema.optional(),
  parentId: identifierSchema.optional(),
  recurrence: recurrenceSchema.optional(),
});

export const updateTaskBodySchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(4000).nullable().optional(),
  dueDate: z.string().datetime().optional().nullable(),
  priority: taskPrioritySchema.optional(),
  status: z.enum(['ACTIVE', 'COMPLETED']).optional(),
  tags: tagsSchema.optional(),
  projectId: identifierSchema.nullable().optional(),
  parentId: identifierSchema.nullable().optional(),
  recurrence: recurrenceSchema.optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const taskQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  // `DELETED` is a soft-delete tombstone and must never be listed.
  status: z.enum(['ACTIVE', 'COMPLETED']).optional(),
  priority: taskPrioritySchema.optional(),
  projectId: identifierSchema.optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: taskSortFieldSchema.default('createdAt'),
});

export const bulkTaskBodySchema = z.object({
  ids: z.array(identifierSchema).min(1).max(100),
  action: z.enum(['COMPLETE', 'DELETE', 'RESTORE']),
});

export const reorderTasksBodySchema = z.object({
  ids: z.array(identifierSchema).min(1).max(200),
});

export type Task = z.infer<typeof taskSchema>;
export type TaskSummary = z.infer<typeof taskSummarySchema>;
export type CreateTaskInput = z.input<typeof createTaskBodySchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskBodySchema>;
export type TaskQuery = z.infer<typeof taskQuerySchema>;
export type TaskQueryInput = z.input<typeof taskQuerySchema>;
export type BulkTaskInput = z.infer<typeof bulkTaskBodySchema>;
export type ReorderTasksInput = z.infer<typeof reorderTasksBodySchema>;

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
  note: z.string().nullable().optional(),
  pausedAt: z.string().nullable(),
  lastResumedAt: z.string().nullable(),
  accumulatedSeconds: z.number().int().nonnegative(),
  task: taskSummarySchema.nullable().optional(),
});

/** Returned as `details` when `POST /sessions` conflicts with an open session. */
export const activeSessionConflictDetailsSchema = z.object({
  code: z.literal('ACTIVE_SESSION_EXISTS'),
  session: focusSessionSchema,
});

export const activeSessionConflictResponseSchema = z.object({
  error: z.string(),
  details: activeSessionConflictDetailsSchema,
});

export const startSessionBodySchema = z.object({
  /** Client-generated UUID for offline-started sessions. */
  id: z.string().uuid().optional(),
  taskId: identifierSchema.optional(),
  /** Local start time; keeps focus duration accurate when replayed later. */
  startedAt: z.string().datetime().optional(),
});

export const pauseSessionBodySchema = z
  .object({
    pausedAt: z.string().datetime().optional(),
  })
  .optional();

export const resumeSessionBodySchema = z
  .object({
    resumedAt: z.string().datetime().optional(),
  })
  .optional();

export const completeSessionBodySchema = z
  .object({
    completed: z.boolean().optional(),
    note: z.string().max(2000).optional(),
    /** Local completion time for offline-replayed sessions. */
    endedAt: z.string().datetime().optional(),
  })
  .optional();

export const updateSessionBodySchema = z.object({
  note: z.string().max(2000).nullable(),
});

export const sessionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  taskId: identifierSchema.optional(),
});

export type FocusSession = z.infer<typeof focusSessionSchema>;
export type ActiveSessionConflictDetails = z.infer<
  typeof activeSessionConflictDetailsSchema
>;
export type ActiveSessionConflictResponse = z.infer<
  typeof activeSessionConflictResponseSchema
>;
export type StartSessionInput = z.infer<typeof startSessionBodySchema>;
export type CompleteSessionInput = z.input<typeof completeSessionBodySchema>;
export type UpdateSessionInput = z.infer<typeof updateSessionBodySchema>;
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

export const insightTotalsSchema = z.object({
  tasksCompleted: z.number().int().nonnegative(),
  focusSessions: z.number().int().nonnegative(),
  focusMinutes: z.number().int().nonnegative(),
});

export const focusGroupSchema = z.object({
  id: z.string().nullable(),
  label: z.string(),
  color: z.string().optional(),
  focusMinutes: z.number().int().nonnegative(),
  focusSessions: z.number().int().nonnegative(),
});

export const hourBucketSchema = z.object({
  hour: z.number().int().min(0).max(23),
  focusMinutes: z.number().int().nonnegative(),
  focusSessions: z.number().int().nonnegative(),
});

export const insightsSchema = z.object({
  thisWeek: insightTotalsSchema,
  previousWeek: insightTotalsSchema,
  focusByTask: z.array(focusGroupSchema),
  focusByProject: z.array(focusGroupSchema),
  productiveHours: z.array(hourBucketSchema),
});

export const dailyStatsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD').optional(),
});

export const monthlyStatsQuerySchema = z.object({
  year: z.coerce.number().int().min(1970).max(9999).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
});

export const exportStatsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type DailyStat = z.infer<typeof dailyStatSchema>;
export type WeeklySummary = z.infer<typeof weeklySummarySchema>;
export type MonthlySummary = z.infer<typeof monthlySummarySchema>;
export type Streak = z.infer<typeof streakSchema>;
export type InsightTotals = z.infer<typeof insightTotalsSchema>;
export type FocusGroup = z.infer<typeof focusGroupSchema>;
export type HourBucket = z.infer<typeof hourBucketSchema>;
export type Insights = z.infer<typeof insightsSchema>;

// ============================================
// REQUEST WRAPPERS (body / params / query)
// ============================================

export const registerRequestSchema = z.object({ body: registerBodySchema });
export const loginRequestSchema = z.object({ body: loginBodySchema });
export const changePasswordRequestSchema = z.object({
  body: changePasswordBodySchema,
});
export const updateProfileRequestSchema = z.object({
  body: updateProfileBodySchema,
});

export const idParamsSchema = z.object({ id: identifierSchema });

export const createTaskRequestSchema = z.object({ body: createTaskBodySchema });
export const updateTaskRequestSchema = z.object({
  params: idParamsSchema,
  body: updateTaskBodySchema,
});
export const idRequestSchema = z.object({ params: idParamsSchema });
export const taskQueryRequestSchema = z.object({ query: taskQuerySchema });
export const bulkTaskRequestSchema = z.object({ body: bulkTaskBodySchema });
export const reorderTasksRequestSchema = z.object({ body: reorderTasksBodySchema });

export const createProjectRequestSchema = z.object({ body: createProjectBodySchema });
export const updateProjectRequestSchema = z.object({
  params: idParamsSchema,
  body: updateProjectBodySchema,
});

export const startSessionRequestSchema = z.object({ body: startSessionBodySchema });export const pauseSessionRequestSchema = z.object({
  params: idParamsSchema,
  body: pauseSessionBodySchema,
});
export const resumeSessionRequestSchema = z.object({
  params: idParamsSchema,
  body: resumeSessionBodySchema,
});
export const completeSessionRequestSchema = z.object({
  params: idParamsSchema,
  body: completeSessionBodySchema,
});
export const updateSessionRequestSchema = z.object({
  params: idParamsSchema,
  body: updateSessionBodySchema,
});
export const sessionQueryRequestSchema = z.object({ query: sessionQuerySchema });

export const dailyStatsQueryRequestSchema = z.object({ query: dailyStatsQuerySchema });
export const monthlyStatsQueryRequestSchema = z.object({ query: monthlyStatsQuerySchema });
export const exportStatsQueryRequestSchema = z.object({ query: exportStatsQuerySchema });
