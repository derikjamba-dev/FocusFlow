"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.databaseQueryDuration = exports.focusSessionCompleted = exports.focusSessionStarted = exports.taskCompleted = exports.taskCreated = exports.activeUsers = exports.httpRequestTotal = exports.httpRequestDuration = exports.register = void 0;
exports.metricsMiddleware = metricsMiddleware;
const prom_client_1 = __importDefault(require("prom-client"));
// Create a Registry
exports.register = new prom_client_1.default.Registry();
// Add default metrics
prom_client_1.default.collectDefaultMetrics({
    register: exports.register,
    prefix: 'focusflow_api_',
});
// Custom metrics
exports.httpRequestDuration = new prom_client_1.default.Histogram({
    name: 'focusflow_api_http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
    registers: [exports.register],
});
exports.httpRequestTotal = new prom_client_1.default.Counter({
    name: 'focusflow_api_http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code'],
    registers: [exports.register],
});
exports.activeUsers = new prom_client_1.default.Gauge({
    name: 'focusflow_api_active_users_total',
    help: 'Number of active users',
    registers: [exports.register],
});
exports.taskCreated = new prom_client_1.default.Counter({
    name: 'focusflow_api_tasks_created_total',
    help: 'Total number of tasks created',
    labelNames: ['priority'],
    registers: [exports.register],
});
exports.taskCompleted = new prom_client_1.default.Counter({
    name: 'focusflow_api_tasks_completed_total',
    help: 'Total number of tasks completed',
    registers: [exports.register],
});
exports.focusSessionStarted = new prom_client_1.default.Counter({
    name: 'focusflow_api_focus_sessions_started_total',
    help: 'Total number of focus sessions started',
    registers: [exports.register],
});
exports.focusSessionCompleted = new prom_client_1.default.Counter({
    name: 'focusflow_api_focus_sessions_completed_total',
    help: 'Total number of focus sessions completed',
    registers: [exports.register],
});
exports.databaseQueryDuration = new prom_client_1.default.Histogram({
    name: 'focusflow_api_database_query_duration_seconds',
    help: 'Duration of database queries in seconds',
    labelNames: ['operation'],
    buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
    registers: [exports.register],
});
// Middleware to track HTTP metrics
function metricsMiddleware(req, res, next) {
    const start = Date.now();
    res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;
        const route = req.route?.path || req.path;
        exports.httpRequestDuration.observe({ method: req.method, route, status_code: res.statusCode }, duration);
        exports.httpRequestTotal.inc({
            method: req.method,
            route,
            status_code: res.statusCode,
        });
    });
    next();
}
//# sourceMappingURL=metrics.js.map