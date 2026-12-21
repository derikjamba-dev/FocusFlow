const SENSITIVE_KEY =
  /(password|passwd|passcode|pwd|token|secret|authorization|cookie|session|access.?code|api.?key|refresh.?token|idempotency.?key|bearer|jwt|client.?secret|private.?key|credential)/i;
const MAX_DEPTH = 4;
const MAX_ITEMS = 50;
const MAX_STRING_LENGTH = 2000;

const REDACTED = '[REDACTED]';

/**
 * Makes request bodies safe to log. Authentication endpoints carry passwords
 * and access codes in the body, so those values must never reach log files or
 * Render's console output ? even when a request fails validation.
 */
export function redactForLog(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}?` : value;
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[TRUNCATED]';
  if (seen.has(value as object)) return '[CIRCULAR]';
  seen.add(value as object);

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ITEMS).map((item) => redactForLog(item, depth + 1, seen));
  }

  const source = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(source).slice(0, MAX_ITEMS)) {
    result[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactForLog(item, depth + 1, seen);
  }
  return result;
}
