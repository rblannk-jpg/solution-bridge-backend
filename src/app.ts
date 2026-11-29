import 'reflect-metadata';
import path from 'path';
import fs from 'fs';
import express from 'express';
import session from 'express-session';
import cors from 'cors';

import { requireSession } from './middleware/auth';
import contactRoutes from './routes/contact';
import authRoutes from './routes/auth';
import tagRoutes from './routes/tags';
import rfqRoutes from './routes/rfq';
import contentRoutes from './routes/content';
import newsletterRoutes from './routes/newsletter';
import mediaRoutes from './routes/media';
import cmsAdminRoutes from './routes/cms-admin';
import adminRoutes from './routes/admin';
import { ensureUploadsDir, UPLOADS_DIR } from './services/media.service';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

const INSECURE_SESSION_PLACEHOLDERS = new Set([
  'dev-session-secret-change-me',
  'change-me-in-env',
  'replace-with-another-long-random-secret',
  'change-this-to-another-long-random-string',
]);

function resolveSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || INSECURE_SESSION_PLACEHOLDERS.has(secret)) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SESSION_SECRET must be set to a strong non-placeholder secret in production.'
      );
    }
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        '⚠ SESSION_SECRET is unset or using a placeholder value — set a strong secret in backend/.env.'
      );
    }
    return secret || 'dev-session-secret-change-me';
  }
  return secret;
}

/**
 * Builds and configures the Express application WITHOUT opening a database
 * connection or binding a port. Kept separate from `index.ts` so the integration
 * suite can mount the real app under supertest (no live server), while the DB
 * lifecycle (init/migrations) is owned by the caller (index bootstrap or the
 * test harness).
 */
export function createApp(): express.Express {
  const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
  const app = express();

  // View engine for the admin dashboard. Works both when running from src/
  // (ts-node-dev) and from dist/ (compiled).
  const localViews = path.join(__dirname, 'views');
  const srcViews = path.join(__dirname, '..', 'src', 'views');
  app.set('view engine', 'ejs');
  app.set('views', fs.existsSync(localViews) ? localViews : srcViews);

  // Accept the configured origin(s) plus any localhost/127.0.0.1 port.
  const allowedOrigins = CORS_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (
          !origin ||
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(origin) ||
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded media assets cross-origin so frontend (e.g. :5173) can load them.
  ensureUploadsDir();
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      dotfiles: 'ignore',
      setHeaders: (res, filePath) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (filePath.toLowerCase().endsWith('.svg')) {
          res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
        }
      },
    })
  );

  // Serve static site assets (/assets/... and /images/...) for admin panel preview and frontend
  const localAssetsDir = path.resolve(__dirname, '..', 'public', 'assets');
  const frontendAssetsDir = path.resolve(__dirname, '..', '..', 'solution-bridge-frontend', 'public', 'assets');
  const staticAssetDirs = [localAssetsDir, frontendAssetsDir].filter((d) => fs.existsSync(d));

  for (const assetDir of staticAssetDirs) {
    app.use(
      '/assets',
      express.static(assetDir, {
        maxAge: '7d',
        dotfiles: 'ignore',
        setHeaders: (res) => {
          res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('X-Content-Type-Options', 'nosniff');
        },
      })
    );
    const imagesDir = path.join(assetDir, 'images');
    if (fs.existsSync(imagesDir)) {
      app.use(
        '/images',
        express.static(imagesDir, {
          maxAge: '7d',
          dotfiles: 'ignore',
          setHeaders: (res) => {
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('X-Content-Type-Options', 'nosniff');
          },
        })
      );
    }
  }
  app.use(
    session({
      secret: resolveSessionSecret(),
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true',
        maxAge: 1000 * 60 * 60 * 10, // 10h
      },
    })
  );

  // ── Public API ────────────────────────────────────────────
  app.use('/api/contact', contactRoutes);
  app.use('/api/rfq', rfqRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/content', contentRoutes);
  app.use('/api/newsletter', newsletterRoutes);

  // ── Admin dashboard (session-protected pages) ─────────────
  app.use('/admin', adminRoutes);

  // ── Admin JSON API (session-protected) ────────────────────
  app.use('/admin/api/media', requireSession, mediaRoutes);
  app.use('/admin/api/cms', requireSession, cmsAdminRoutes);
  app.use('/admin/api', requireSession, tagRoutes);

  // Health check
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  // Public, read-only status endpoint.
  app.get('/api/status', (_req, res) => {
    res.json({
      success: true,
      data: {
        service: 'SolutionBridge API',
        status: 'operational',
        version: '1.0.0',
        endpoints: ['/api/contact/submit', '/api/rfq/submit', '/api/auth/login'],
      },
    });
  });

  // ── Error handling (must be registered LAST) ──────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
