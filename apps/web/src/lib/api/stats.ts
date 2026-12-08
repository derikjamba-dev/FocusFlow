import type {
  DailyStat,
  Insights,
  MonthlySummary,
  Streak,
  WeeklySummary,
} from '@focusflow/types';
import { apiClient } from './client';

export type { DailyStat, Insights, MonthlySummary, Streak, WeeklySummary };

export const statsApi = {
  daily: async (date?: string): Promise<DailyStat> => {
    const res = await apiClient.get<DailyStat>('/stats/daily', {
      params: date ? { date } : undefined,
    });
    return res.data;
  },
  streak: async (): Promise<Streak> => {
    const res = await apiClient.get<Streak>('/stats/streak');
    return res.data;
  },
  weekly: async (): Promise<WeeklySummary> => {
    const res = await apiClient.get<WeeklySummary>('/stats/weekly');
    return res.data;
  },
  monthly: async (year?: number, month?: number): Promise<MonthlySummary> => {
    const res = await apiClient.get<MonthlySummary>('/stats/monthly', {
      params: { year, month },
    });
    return res.data;
  },
  insights: async (): Promise<Insights> => {
    const res = await apiClient.get<Insights>('/stats/insights');
    return res.data;
  },
  exportUrl: () => {
    const base = apiClient.defaults.baseURL ?? '';
    return `${base.replace(/\/$/, '')}/stats/export`;
  },
};
