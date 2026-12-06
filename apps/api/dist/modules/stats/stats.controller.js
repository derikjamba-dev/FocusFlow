"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StatsController = void 0;
const stats_service_1 = require("./stats.service");
const statsService = new stats_service_1.StatsService();
class StatsController {
    async getDailyStats(req, res, next) {
        try {
            const { date } = req.query;
            const stats = await statsService.getDailyStats(date);
            res.json(stats);
        }
        catch (error) {
            next(error);
        }
    }
    async getStreak(req, res, next) {
        try {
            const streak = await statsService.getStreak();
            res.json({ streak });
        }
        catch (error) {
            next(error);
        }
    }
    async getWeeklySummary(req, res, next) {
        try {
            const summary = await statsService.getWeeklySummary();
            res.json(summary);
        }
        catch (error) {
            next(error);
        }
    }
    async getMonthlySummary(req, res, next) {
        try {
            const { year, month } = req.query;
            const summary = await statsService.getMonthlySummary(year ? Number(year) : undefined, month ? Number(month) : undefined);
            res.json(summary);
        }
        catch (error) {
            next(error);
        }
    }
}
exports.StatsController = StatsController;
//# sourceMappingURL=stats.controller.js.map