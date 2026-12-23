/**
 * @file backend/src/app.js
 * @description Express application factory wiring CORS, JSON body parsing, API routes, and centralized error handling.
 */

import compression from 'compression';
import cors from 'cors';
import express from 'express';
import { isDatabaseConnected } from './config/db.js';
import { env } from './config/env.js';
import {
  applyHttpHardening,
  applyInputSanitization,
  createRateLimiters,
} from './middleware/security.middleware.js';
import {
  frontendGamesImagesDir,
  frontendProductsImagesDir,
  uploadsDir,
} from './middleware/upload.middleware.js';
import { adminRouter, invalidateAdminBootstrapCache } from './routes/admin.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { catalogRouter, invalidateCatalogCache } from './routes/catalog.routes.js';
import { ordersRouter } from './routes/orders.routes.js';
import { paymentsRouter } from './routes/payments.routes.js';

/**
 * Invalidates the public catalog cache after successful mutating requests.
 * @param {import('express').Request} req - Express request.
 * @param {import('express').Response} res - Express response.
 * @param {import('express').NextFunction} next - Express next middleware.
 * @returns {void}
 */
function invalidateCatalogOnMutation(req, res, next) {
  const method = String(req.method || '').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 400) {
        invalidateCatalogCache();
        invalidateAdminBootstrapCache();
      }
    });
  }
  next();
}

/**
 * Builds and returns a configured, security-hardened Express application instance.
 * @param {{ apiMax?: number, authMax?: number, orderMax?: number, adminMax?: number }} [rateLimitOverrides={}] - Optional limiter caps for testing.
 * @returns {import('express').Express} Express app.
 */
export function createApp(rateLimitOverrides = {}) {
  const app = express();

  applyHttpHardening(app);
  app.use(compression({ threshold: 1024 }));
  const limiters = createRateLimiters(rateLimitOverrides);

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const rawHost = String(req.headers.host || '').trim();
      const reqHost = rawHost.replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').split(':')[0].toLowerCase();
      const isLoopback = (h) => h === 'localhost' || h === '127.0.0.1' || h === '::1';
      let sameHostOrigin = false;
      if (origin && reqHost) {
        try {
          const originHost = new URL(origin).hostname.replace(/^\[|\]$/g, '').toLowerCase();
          sameHostOrigin = originHost === reqHost || (isLoopback(originHost) && isLoopback(reqHost));
        } catch {
          sameHostOrigin = false;
        }
      }

      const allowed = !origin || env.clientOrigins.includes(origin) || sameHostOrigin;

      if (allowed) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
          credentials: true,
        });
        return;
      }
      callback(null, { origin: false });
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  applyInputSanitization(app);

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      fallthrough: true,
      index: false,
      maxAge: '7d',
    })
  );
  app.use(
    '/images/products',
    express.static(frontendProductsImagesDir, {
      fallthrough: true,
      index: false,
      maxAge: '7d',
    })
  );
  app.use(
    '/images/games',
    express.static(frontendGamesImagesDir, {
      fallthrough: true,
      index: false,
      maxAge: '7d',
    })
  );

  app.use('/api', limiters.apiLimiter);

  app.get('/', (_req, res) => {
    res.json({
      ok: true,
      service: 'gamedeals-backend',
      health: '/api/health',
      dbConnected: isDatabaseConnected(),
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'gamedeals-backend',
      dbConnected: isDatabaseConnected(),
      paymentMode: env.payment.mode,
    });
  });

  app.use('/api/auth/captcha', limiters.captchaLimiter);
  app.use('/api/auth/login', limiters.authLimiter);
  app.use('/api/auth/register', limiters.authLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/orders', limiters.orderLimiter, invalidateCatalogOnMutation, ordersRouter);
  app.use('/api/payments', limiters.orderLimiter, invalidateCatalogOnMutation, paymentsRouter);
  app.use('/api/admin', limiters.adminLimiter, invalidateCatalogOnMutation, adminRouter);
  app.use('/api', catalogRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    const status = err.status || 500;
    const message =
      status >= 500 && env.nodeEnv === 'production'
        ? 'Internal server error.'
        : err.message || 'Internal server error.';
    res.status(status).json({ error: message });
  });

  return app;
}
