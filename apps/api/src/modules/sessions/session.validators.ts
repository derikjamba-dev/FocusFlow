import {
  completeSessionRequestSchema,
  idRequestSchema,
  sessionQueryRequestSchema,
  startSessionRequestSchema,
  updateSessionRequestSchema,
} from '@focusflow/types';

export const startSessionSchema = startSessionRequestSchema;
export const completeSessionSchema = completeSessionRequestSchema;
export const updateSessionSchema = updateSessionRequestSchema;
export const sessionIdSchema = idRequestSchema;
export const sessionQuerySchema = sessionQueryRequestSchema;
