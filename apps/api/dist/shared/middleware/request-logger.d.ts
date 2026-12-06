import { Request, Response, NextFunction } from 'express';
export declare const requestLogger: (req: import("http").IncomingMessage, res: import("http").ServerResponse<import("http").IncomingMessage>, callback: (err?: Error) => void) => void;
export declare function errorLogger(err: Error, req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=request-logger.d.ts.map