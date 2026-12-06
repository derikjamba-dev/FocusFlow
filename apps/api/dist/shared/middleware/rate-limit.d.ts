export declare const createRateLimiter: (options: {
    max: number;
    windowMs: number;
    keyPrefix?: string;
    message?: string;
}) => import("express-rate-limit").RateLimitRequestHandler;
export declare const apiRateLimit: import("express-rate-limit").RateLimitRequestHandler;
export declare const premiumRateLimit: import("express-rate-limit").RateLimitRequestHandler;
export declare const taskCreationLimit: import("express-rate-limit").RateLimitRequestHandler;
//# sourceMappingURL=rate-limit.d.ts.map