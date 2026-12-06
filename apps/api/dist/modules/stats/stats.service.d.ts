export declare class StatsService {
    getDailyStats(date?: string): Promise<any>;
    getStreak(): Promise<number>;
    getWeeklySummary(): Promise<any>;
    getMonthlySummary(year?: number, month?: number): Promise<any>;
    updateDailyStats(date: Date, updates: {
        tasksCompleted?: number;
        focusSessions?: number;
        focusMinutes?: number;
    }): Promise<void>;
}
//# sourceMappingURL=stats.service.d.ts.map