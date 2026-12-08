import {
  createTaskRequestSchema,
  idRequestSchema,
  taskQueryRequestSchema,
  updateTaskRequestSchema,
} from '@focusflow/types';

/**
 * Request schemas live in `@focusflow/types` so the API, web and mobile all
 * validate against the same contract.
 */
export const createTaskSchema = createTaskRequestSchema;
export const updateTaskSchema = updateTaskRequestSchema;
export const taskIdSchema = idRequestSchema;
export const taskQuerySchema = taskQueryRequestSchema;
