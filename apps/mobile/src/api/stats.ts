import type {
  DailyStat,
  MonthlySummary,
  Streak,
  WeeklySummary,
} from '@focusflow/types';
import { apiClient } from './client';

export type { DailyStat, MonthlySummary, Streak, WeeklySummary };

export async function getDailyStats(date?: string): Promise<DailyStat> {
  const res = await apiClient.get<DailyStat>('/stats/daily', {
    params: date ? { date } : {},
  });
  return res.data;
}

export async function getStreak(): Promise<Streak> {
  const res = await apiClient.get<Streak>('/stats/streak');
  return res.data;
}

export async function getWeeklyStats(): Promise<WeeklySummary> {
  const res = await apiClient.get<WeeklySummary>('/stats/weekly');
  return res.data;
}

export async function getMonthlyStats(
  year?: number,
  month?: number,
): Promise<MonthlySummary> {
  const res = await apiClient.get<MonthlySummary>('/stats/monthly', {
    params: { year, month },
  });
  return res.data;
}
