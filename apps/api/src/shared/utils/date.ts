/**
 * Local-time date helpers.
 *
 * The application is used by people in different timezones, so a "day" must
 * always be the user's local day — never the UTC day. Using
 * `toISOString().split('T')[0]` flips the day around midnight and corrupts
 * streaks/analytics. These helpers are the single source of truth for that
 * convention on the API.
 */

/** Returns `YYYY-MM-DD` for the given date in local time. */
export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Midnight (local) of the given date. */
export function startOfLocalDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Last millisecond (local) of the given date. */
export function endOfLocalDay(date: Date = new Date()): Date {
  const d = startOfLocalDay(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Parses a `YYYY-MM-DD` key into a local Date at midnight. */
export function dateFromLocalKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

/**
 * Parses a `YYYY-MM-DD` key into a Date at **UTC** midnight.
 * Use this when writing/reading Postgres `DATE` columns: Prisma serializes
 * dates in UTC, so a local-midnight Date would shift the day in timezones
 * ahead of UTC (e.g. UTC+9).
 */
export function dbDateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1));
}

/** Adds `days` (can be negative) to a date, preserving local midnight. */
export function addLocalDays(date: Date, days: number): Date {
  const d = startOfLocalDay(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * `DailyStat.date` is a Postgres `DATE` (no timezone). Prisma reads it back as
 * a Date at UTC midnight, so the calendar value must be read with UTC getters.
 */
export function dbDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}
