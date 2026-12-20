jest.mock('../utils/logger', () => ({
  logger: {
    error: jest.fn(),
  },
}));

import { Request, Response, NextFunction } from 'express';
import { errorHandler } from './error-handler';
import { ConflictError, ValidationError } from '../utils/errors';

function mockResponse() {
  return {
    locals: {},
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
}

function mockRequest() {
  return {
    method: 'POST',
    path: '/sessions',
    body: {},
    ip: '127.0.0.1',
  } as unknown as Request;
}

describe('errorHandler', () => {
  it('includes structured details from operational errors', () => {
    const details = {
      code: 'ACTIVE_SESSION_EXISTS',
      session: { id: 'session-1' },
    };
    const res = mockResponse();

    errorHandler(
      new ConflictError('An active session already exists', details),
      mockRequest(),
      res,
      jest.fn() as NextFunction
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: 'An active session already exists',
      details,
    });
  });

  it('keeps validation error details backwards compatible', () => {
    const errors = [{ field: 'title', message: 'Title is required' }];
    const res = mockResponse();

    errorHandler(
      new ValidationError('Validation failed', errors),
      mockRequest(),
      res,
      jest.fn() as NextFunction
    );

    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Validation failed',
      details: errors,
    });
  });
});
