"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.taskCreationLimit = exports.premiumRateLimit = exports.apiRateLimit = exports.createRateLimiter = void 0;
const express_rate_limit_1 = require("express-rate-limit");
const rate_limit_redis_1 = __importDefault(require("rate-limit-redis"));
const redis_1 = require("../database/redis");
const createRateLimiter = (options) => {
    const sendCommand = (...args) => redis_1.redis.call(...args);
    return (0, express_rate_limit_1.rateLimit)({
        store: new rate_limit_redis_1.default({
            sendCommand,
            prefix: options.keyPrefix || 'rl:',
        }),
        windowMs: options.windowMs,
        max: options.max,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: options.message || 'Too many requests, please try again later.' },
        skipSuccessfulRequests: false,
    });
};
exports.createRateLimiter = createRateLimiter;
exports.apiRateLimit = (0, exports.createRateLimiter)({
    max: 100,
    windowMs: 60 * 1000, // 1 minute
    keyPrefix: 'rl:api:',
});
exports.premiumRateLimit = (0, exports.createRateLimiter)({
    max: 500,
    windowMs: 60 * 1000, // 1 minute
    keyPrefix: 'rl:premium:',
});
exports.taskCreationLimit = (0, exports.createRateLimiter)({
    max: 30,
    windowMs: 60 * 1000, // 1 minute
    keyPrefix: 'rl:task:create:',
    message: 'Too many tasks created, please slow down.',
});
//# sourceMappingURL=rate-limit.js.map