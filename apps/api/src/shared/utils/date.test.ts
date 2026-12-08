import {
  addLocalDays,
  dateFromLocalKey,
  dbDateFromKey,
  dbDateKey,
  localDateKey,
} from './date';

describe('local date helpers', () => {
  it('formats a local date key without timezone drift', () => {
    expect(localDateKey(new Date(2026, 11, 8, 23, 59, 59))).toBe('2026-12-08');
    expect(localDateKey(new Date(2026, 0, 1, 0, 0, 0))).toBe('2026-01-01');
  });

  it('parses a key back to local midnight', () => {
    const date = dateFromLocalKey('2026-12-08');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(8);
    expect(date.getHours()).toBe(0);
  });

  it('adds days across month boundaries', () => {
    const result = addLocalDays(dateFromLocalKey('2026-12-31'), 1);
    expect(localDateKey(result)).toBe('2027-01-01');
  });

  it('reads Postgres DATE values through UTC getters', () => {
    expect(dbDateKey(new Date('2026-12-08T00:00:00.000Z'))).toBe('2026-12-08');
  });

  it('writes DATE keys at UTC midnight (timezone independent)', () => {
    expect(dbDateFromKey('2026-12-08').toISOString()).toBe(
      '2026-12-08T00:00:00.000Z',
    );
  });
});
