"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cacheService = exports.CacheService = void 0;
const redis_1 = require("../database/redis");
const logger_1 = require("../utils/logger");
class CacheService {
    /**
     * Get value from cache
     */
    async get(key) {
        try {
            const data = await redis_1.redis.get(key);
            return data ? JSON.parse(data) : null;
        }
        catch (error) {
            logger_1.logger.error('Cache get error:', error);
            return null;
        }
    }
    /**
     * Set value in cache with optional TTL
     */
    async set(key, value, ttl) {
        try {
            const serialized = JSON.stringify(value);
            if (ttl) {
                await redis_1.redis.setex(key, ttl, serialized);
            }
            else {
                await redis_1.redis.set(key, serialized);
            }
        }
        catch (error) {
            logger_1.logger.error('Cache set error:', error);
        }
    }
    /**
     * Delete key(s) from cache
     */
    async del(key) {
        try {
            if (Array.isArray(key)) {
                if (key.length > 0)
                    await redis_1.redis.del(...key);
            }
            else {
                await redis_1.redis.del(key);
            }
        }
        catch (error) {
            logger_1.logger.error('Cache delete error:', error);
        }
    }
    /**
     * Invalidate all keys matching pattern
     */
    async invalidatePattern(pattern) {
        try {
            const keys = await redis_1.redis.keys(pattern);
            if (keys.length > 0) {
                await redis_1.redis.del(...keys);
            }
        }
        catch (error) {
            logger_1.logger.error('Cache invalidate pattern error:', error);
        }
    }
    /**
     * Check if key exists
     */
    async exists(key) {
        try {
            const result = await redis_1.redis.exists(key);
            return result === 1;
        }
        catch (error) {
            logger_1.logger.error('Cache exists error:', error);
            return false;
        }
    }
    /**
     * Set expiration on existing key
     */
    async expire(key, seconds) {
        try {
            await redis_1.redis.expire(key, seconds);
        }
        catch (error) {
            logger_1.logger.error('Cache expire error:', error);
        }
    }
    /**
     * Increment counter
     */
    async increment(key, amount = 1) {
        try {
            return await redis_1.redis.incrby(key, amount);
        }
        catch (error) {
            logger_1.logger.error('Cache increment error:', error);
            return 0;
        }
    }
}
exports.CacheService = CacheService;
exports.cacheService = new CacheService();
//# sourceMappingURL=cache.service.js.map