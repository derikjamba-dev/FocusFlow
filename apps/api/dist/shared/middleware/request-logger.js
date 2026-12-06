"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLogger = void 0;
exports.errorLogger = errorLogger;
const morgan_1 = __importDefault(require("morgan"));
const logger_1 = require("../utils/logger");
// Custom tokens
morgan_1.default.token('user-id', (req) => req.user?.id || 'anonymous');
morgan_1.default.token('body', (req) => JSON.stringify(req.body));
exports.requestLogger = (0, morgan_1.default)(':method :url :status :response-time ms - :user-id', {
    stream: logger_1.logStream,
    skip: (req) => req.url === '/health' || req.url === '/metrics',
});
// Detailed error logging middleware
function errorLogger(err, req, res, next) {
    logger_1.logger.error('Request error', {
        error: err.message,
        stack: err.stack,
        method: req.method,
        url: req.url,
        body: req.body,
        userId: req.user?.id,
        ip: req.ip,
        userAgent: req.get('user-agent'),
    });
    next(err);
}
//# sourceMappingURL=request-logger.js.map