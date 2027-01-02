import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { logger } from '@/shared/utils/logger';
import { requestLogger } from '@/shared/middleware/request-logger';
import { errorHandler } from '@/shared/middleware/error-handler';
import { notFoundHandler } from '@/shared/middleware/not-found';
import { metricsMiddleware } from '@/shared/utils/metrics';
import { register } from '@/shared/utils/metrics';
import { authenticate } from '@/shared/middleware/authenticate';
import { idempotency } from '@/shared/middleware/idempotency';

// Import routes
import authRoutes from '@/modules/auth/auth.routes';
import taskRoutes from '@/modules/tasks/task.routes';
import sessionRoutes from '@/modules/sessions/session.routes';
import statsRoutes from '@/modules/stats/stats.routes';
import projectRoutes from '@/modules/projects/project.routes';

export const app: Application = express();

// Behind Render/other reverse proxies, trust the first proxy hop so that
// express-rate-limit sees the real client IP instead of the proxy IP.
app.set('trust proxy', 1);

// ── CORS — must be FIRST, before helmet and everything else ──────────────────
// Restrict origins instead of reflecting every origin (`origin: true`).
// Set CORS_ORIGINS to a comma-separated allowlist in production.
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:8081',
  'http://127.0.0.1:8081',
];

function isOriginAllowed(origin: string): boolean {
  const configured = (
    process.env.CORS_ORIGINS ||
    process.env.ALLOWED_ORIGINS ||
    process.env.WEB_URL ||
    ''
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const allowed = configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
  if (allowed.includes(origin)) return true;

  // Render assigns suffixed hostnames (e.g. focusflow-web-xxxx.onrender.com).
  // Allow HTTPS Render origins so the deployed web/PWA can call the API.
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && url.hostname.endsWith('.onrender.com');
  } catch {
    return false;
  }
}

const corsOptions: cors.CorsOptions = {
  origin(origin, callback) {
    // No Origin header = same-origin, curl, mobile WebView, server-to-server.
    if (!origin) {
      return callback(null, true);
    }
    return callback(null, isOriginAllowed(origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Idempotency-Key'],
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

// Handles OPTIONS preflight for all routes (fallback)
app.options('*', cors(corsOptions));

// Ensure CORS headers on every response including errors (fallback)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin) && !res.headersSent) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS' && !res.headersSent) {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Idempotency-Key');
    return res.sendStatus(200);
  }
  next();
});

// ============================================
// SECURITY MIDDLEWARE
// ============================================
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: false,
  crossOriginOpenerPolicy: false,
}));

// ============================================
// BODY PARSING
// ============================================
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ============================================
// LOGGING
// ============================================
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}
app.use(requestLogger);

// ============================================
// METRICS
// ============================================
app.use(metricsMiddleware);

// ============================================
// HEALTH CHECKS
// ============================================
app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime() 
  });
});

app.get('/health/ready', async (req: Request, res: Response) => {
  try {
    const { prisma } = await import('@/shared/database/prisma');
    const { redis } = await import('@/shared/database/redis');
    
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    
    res.json({ 
      status: 'ready',
      checks: {
        database: 'ok',
        cache: 'ok',
      }
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'not ready',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Metrics endpoint (protect with METRICS_TOKEN when configured)
app.get('/metrics', async (req: Request, res: Response) => {
  const token = process.env.METRICS_TOKEN;
  if (token) {
    const provided = req.headers.authorization;
    if (provided !== `Bearer ${token}`) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
  }

  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

// ============================================
// API ROUTES
// ============================================
const API_PREFIX = '/api/v1';

// Public authentication endpoints (register/login).
app.use(`${API_PREFIX}/auth`, authRoutes);

// Everything below requires a valid Bearer token. Idempotency runs after
// authentication so replayed offline mutations are scoped to the user.
app.use(API_PREFIX, authenticate);
app.use(API_PREFIX, idempotency);

app.use(`${API_PREFIX}/tasks`, taskRoutes);
app.use(`${API_PREFIX}/sessions`, sessionRoutes);
app.use(`${API_PREFIX}/stats`, statsRoutes);
app.use(`${API_PREFIX}/projects`, projectRoutes);

// Root endpoint
app.get('/', (req: Request, res: Response) => {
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
app.use(notFoundHandler);
app.use(errorHandler);

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: Error) => {
  logger.error('Unhandled Rejection:', reason);
  throw reason;
});

process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});
