import {
  completeSessionRequestSchema,
  idRequestSchema,
  pauseSessionRequestSchema,
  resumeSessionRequestSchema,
  sessionQueryRequestSchema,
  startSessionRequestSchema,
  updateSessionRequestSchema,
} from '@focusflow/types';

export const startSessionSchema = startSessionRequestSchema;
export const pauseSessionSchema = pauseSessionRequestSchema;
export const resumeSessionSchema = resumeSessionRequestSchema;
export const completeSessionSchema = completeSessionRequestSchema;
export const updateSessionSchema = updateSessionRequestSchema;
export const sessionIdSchema = idRequestSchema;
export const sessionQuerySchema = sessionQueryRequestSchema;
