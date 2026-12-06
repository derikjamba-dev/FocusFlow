"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const stats_controller_1 = require("./stats.controller");
const router = (0, express_1.Router)();
const controller = new stats_controller_1.StatsController();
router.get('/daily', controller.getDailyStats.bind(controller));
router.get('/streak', controller.getStreak.bind(controller));
router.get('/weekly', controller.getWeeklySummary.bind(controller));
router.get('/monthly', controller.getMonthlySummary.bind(controller));
exports.default = router;
//# sourceMappingURL=stats.routes.js.map