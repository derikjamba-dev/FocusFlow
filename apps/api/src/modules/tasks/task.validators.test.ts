import { taskQuerySchema } from './task.validators';

describe('taskQuerySchema', () => {
  it('rejects DELETED from the public status filter', () => {
    expect(() =>
      taskQuerySchema.parse({ query: { status: 'DELETED' } }),
    ).toThrow();
  });

  it('accepts ACTIVE/COMPLETED and coerces pagination values', () => {
    expect(
      taskQuerySchema.parse({
        query: { page: '2', limit: '10', status: 'ACTIVE' },
      }),
    ).toMatchObject({
      query: { page: 2, limit: 10, status: 'ACTIVE' },
    });
  });
});
