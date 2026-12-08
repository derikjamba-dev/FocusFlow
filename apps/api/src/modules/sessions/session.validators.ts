import {
  completeSessionRequestSchema,
  idRequestSchema,
  sessionQueryRequestSchema,
  startSessionRequestSchema,
} from '@focusflow/types';

export const startSessionSchema = startSessionRequestSchema;
export const completeSessionSchema = completeSessionRequestSchema;
export const sessionIdSchema = idRequestSchema;
export const sessionQuerySchema = sessionQueryRequestSchema;
