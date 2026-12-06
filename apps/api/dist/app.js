"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const morgan_1 = __importDefault(require("morgan"));
const logger_1 = require("./shared/utils/logger");
const request_logger_1 = require("./shared/middleware/request-logger");
const error_handler_1 = require("./shared/middleware/error-handler");
const not_found_1 = require("./shared/middleware/not-found");
const metrics_1 = require("./shared/utils/metrics");
const metrics_2 = require("./shared/utils/metrics");
// Import routes
const task_routes_1 = __importDefault(require("./modules/tasks/task.routes"));
const session_routes_1 = __importDefault(require("./modules/sessions/session.routes"));
const stats_routes_1 = __importDefault(require("./modules/stats/stats.routes"));
exports.app = (0, express_1.default)();
// ── CORS — must be FIRST, before helmet and everything else ──────────────────
const corsOptions = {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    optionsSuccessStatus: 200,
};
exports.app.use((0, cors_1.default)(corsOptions));
// Handles OPTIONS preflight for all routes (fallback)
exports.app.options('*', (0, cors_1.default)(corsOptions));
// Ensure CORS headers on every response including errors (fallback)
exports.app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && !res.headersSent) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    if (req.method === 'OPTIONS' && !res.headersSent) {
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
        return res.sendStatus(200);
    }
    next();
});
// ============================================
// SECURITY MIDDLEWARE
// ============================================
exports.app.use((0, helmet_1.default)({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
    crossOriginOpenerPolicy: false,
}));
// ============================================
// BODY PARSING
// ============================================
exports.app.use(express_1.default.json({ limit: '10kb' }));
exports.app.use(express_1.default.urlencoded({ extended: true, limit: '10kb' }));
// ============================================
// LOGGING
// ============================================
if (process.env.NODE_ENV === 'development') {
    exports.app.use((0, morgan_1.default)('dev'));
}
exports.app.use(request_logger_1.requestLogger);
// ============================================
// METRICS
// ============================================
exports.app.use(metrics_1.metricsMiddleware);
// ============================================
// HEALTH CHECKS
// ============================================
exports.app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});
exports.app.get('/health/ready', async (req, res) => {
    try {
        const { prisma } = await Promise.resolve().then(() => __importStar(require('./shared/database/prisma')));
        const { redis } = await Promise.resolve().then(() => __importStar(require('./shared/database/redis')));
        await prisma.$queryRaw `SELECT 1`;
        await redis.ping();
        res.json({
            status: 'ready',
            checks: {
                database: 'ok',
                cache: 'ok',
            }
        });
    }
    catch (error) {
        res.status(503).json({
            status: 'not ready',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
// Metrics endpoint
exports.app.get('/metrics', async (req, res) => {
    res.set('Content-Type', metrics_2.register.contentType);
    res.end(await metrics_2.register.metrics());
});
// ============================================
// API ROUTES
// ============================================
const API_PREFIX = '/api/v1';
exports.app.use(`${API_PREFIX}/tasks`, task_routes_1.default);
exports.app.use(`${API_PREFIX}/sessions`, session_routes_1.default);
exports.app.use(`${API_PREFIX}/stats`, stats_routes_1.default);
// Root endpoint
exports.app.get('/', (req, res) => {
    res.json({
        name: 'FocusFlow API',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            health: '/health',
            metrics: '/metrics',
            api: API_PREFIX,
        }
    });
});
// ============================================
// ERROR HANDLING
// ============================================
exports.app.use(not_found_1.notFoundHandler);
exports.app.use(error_handler_1.errorHandler);
// Handle unhandled promise rejections
process.on('unhandledRejection', (reason) => {
    logger_1.logger.error('Unhandled Rejection:', reason);
    throw reason;
});
process.on('uncaughtException', (error) => {
    logger_1.logger.error('Uncaught Exception:', error);
    process.exit(1);
});
//# sourceMappingURL=app.js.map