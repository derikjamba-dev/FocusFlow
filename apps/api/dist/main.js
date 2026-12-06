"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../../.env') });
require("express-async-errors");
const app_1 = require("./app");
const logger_1 = require("./shared/utils/logger");
const prisma_1 = require("./shared/database/prisma");
const redis_1 = require("./shared/database/redis");
const queue_service_1 = require("./shared/queues/queue.service");
const PORT = Number(process.env.PORT || process.env.API_PORT || 4000);
async function bootstrap() {
    try {
        // Test database connection
        await prisma_1.prisma.$connect();
        logger_1.logger.info('✅ Database connected');
        // Test Redis connection
        await redis_1.redis.ping();
        logger_1.logger.info('✅ Redis connected');
        // Start background workers
        (0, queue_service_1.startWorkers)();
        logger_1.logger.info('✅ Background workers started');
        // Start server
        const server = app_1.app.listen(PORT, '0.0.0.0', () => {
            logger_1.logger.info(`🚀 API server running on port ${PORT}`);
            logger_1.logger.info(`📝 Environment: ${process.env.NODE_ENV}`);
            logger_1.logger.info(`🔗 API URL: http://localhost:${PORT}`);
        });
        // Graceful shutdown
        const gracefulShutdown = async (signal) => {
            logger_1.logger.info(`${signal} signal received: closing HTTP server`);
            server.close(async () => {
                logger_1.logger.info('HTTP server closed');
                // Close database connections
                await prisma_1.prisma.$disconnect();
                logger_1.logger.info('Database disconnected');
                await redis_1.redis.quit();
                logger_1.logger.info('Redis disconnected');
                process.exit(0);
            });
            // Force close after 10 seconds
            setTimeout(() => {
                logger_1.logger.error('Forcing shutdown after timeout');
                process.exit(1);
            }, 10000);
        };
        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    }
    catch (error) {
        logger_1.logger.error('Failed to start server:', error);
        process.exit(1);
    }
}
bootstrap();
//# sourceMappingURL=main.js.map