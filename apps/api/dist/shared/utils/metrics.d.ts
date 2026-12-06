import { Request, Response, NextFunction } from 'express';
import prometheus from 'prom-client';
export declare const register: prometheus.Registry<"text/plain; version=0.0.4; charset=utf-8">;
export declare const httpRequestDuration: prometheus.Histogram<"route" | "method" | "status_code">;
export declare const httpRequestTotal: prometheus.Counter<"route" | "method" | "status_code">;
export declare const activeUsers: prometheus.Gauge<string>;
export declare const taskCreated: prometheus.Counter<"priority">;
export declare const taskCompleted: prometheus.Counter<string>;
export declare const focusSessionStarted: prometheus.Counter<string>;
export declare const focusSessionCompleted: prometheus.Counter<string>;
export declare const databaseQueryDuration: prometheus.Histogram<"operation">;
export declare function metricsMiddleware(req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=metrics.d.ts.map