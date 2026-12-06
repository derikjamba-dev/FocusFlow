"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redis = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const logger_1 = require("../utils/logger");
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
exports.redis = new ioredis_1.default(REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
    },
});
exports.redis.on('connect', () => {
    logger_1.logger.info('Redis client connected');
});
exports.redis.on('ready', () => {
    logger_1.logger.info('Redis client ready');
});
exports.redis.on('error', (err) => {
    logger_1.logger.error('Redis client error:', err);
});
exports.redis.on('close', () => {
    logger_1.logger.warn('Redis client connection closed');
});
// Graceful shutdown
process.on('beforeExit', async () => {
    await exports.redis.quit();
});
// Connect to Redis
exports.redis.connect().catch((err) => {
    logger_1.logger.error('Failed to connect to Redis:', err);
});
//# sourceMappingURL=redis.js.map