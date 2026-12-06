export declare class CacheService {
    /**
     * Get value from cache
     */
    get<T>(key: string): Promise<T | null>;
    /**
     * Set value in cache with optional TTL
     */
    set(key: string, value: any, ttl?: number): Promise<void>;
    /**
     * Delete key(s) from cache
     */
    del(key: string | string[]): Promise<void>;
    /**
     * Invalidate all keys matching pattern
     */
    invalidatePattern(pattern: string): Promise<void>;
    /**
     * Check if key exists
     */
    exists(key: string): Promise<boolean>;
    /**
     * Set expiration on existing key
     */
    expire(key: string, seconds: number): Promise<void>;
    /**
     * Increment counter
     */
    increment(key: string, amount?: number): Promise<number>;
}
export declare const cacheService: CacheService;
//# sourceMappingURL=cache.service.d.ts.map