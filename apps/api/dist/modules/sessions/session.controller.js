"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionController = void 0;
const session_service_1 = require("./session.service");
const metrics_1 = require("../../shared/utils/metrics");
const sessionService = new session_service_1.SessionService();
class SessionController {
    async startSession(req, res, next) {
        try {
            const { taskId } = req.body;
            const session = await sessionService.startSession(taskId);
            metrics_1.focusSessionStarted.inc();
            res.status(201).json(session);
        }
        catch (error) {
            next(error);
        }
    }
    async completeSession(req, res, next) {
        try {
            const { id } = req.params;
            const session = await sessionService.completeSession(id);
            metrics_1.focusSessionCompleted.inc();
            res.json(session);
        }
        catch (error) {
            next(error);
        }
    }
    async getSessions(req, res, next) {
        try {
            const { page = 1, limit = 20, taskId } = req.query;
            const result = await sessionService.getSessions({
                page: Number(page),
                limit: Math.min(Number(limit), 100),
                taskId: taskId,
            });
            res.json(result);
        }
        catch (error) {
            next(error);
        }
    }
    async getSessionById(req, res, next) {
        try {
            const { id } = req.params;
            const session = await sessionService.getSessionById(id);
            res.json(session);
        }
        catch (error) {
            next(error);
        }
    }
}
exports.SessionController = SessionController;
//# sourceMappingURL=session.controller.js.map