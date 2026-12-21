import { redactForLog } from './safe-log';

describe('redactForLog', () => {
  it('redacts credentials at every nesting level', () => {
    const result = redactForLog({
      email: 'user@example.com',
      password: 'super-secret',
      nested: {
        currentPassword: 'old-secret',
        accessCode: 'invite-secret',
        token: 'jwt-secret',
        clientSecret: 'client-secret',
        privateKey: 'private-key-secret',
      },
      list: [{ newPassword: 'new-secret' }],
    }) as Record<string, any>;

    expect(result.email).toBe('user@example.com');
    expect(result.password).toBe('[REDACTED]');
    expect(result.nested.currentPassword).toBe('[REDACTED]');
    expect(result.nested.accessCode).toBe('[REDACTED]');
    expect(result.nested.token).toBe('[REDACTED]');
    expect(result.nested.clientSecret).toBe('[REDACTED]');
    expect(result.nested.privateKey).toBe('[REDACTED]');
    expect(result.list[0].newPassword).toBe('[REDACTED]');
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('truncates very large strings and tolerates circular objects', () => {
    const circular: Record<string, unknown> = { value: 'x'.repeat(3000) };
    circular.self = circular;

    const result = redactForLog(circular) as Record<string, any>;

    expect(result.value.length).toBeLessThan(3000);
    expect(result.self).toBe('[CIRCULAR]');
  });
});
