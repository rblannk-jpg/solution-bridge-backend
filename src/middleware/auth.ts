import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { UnauthorizedError } from '../errors/AppError';

// Augment express-session data with our admin user field.
declare module 'express-session' {
  interface SessionData {
    user?: string;
  }
}

/**
 * Session guard for the Thymeleaf-equivalent admin dashboard and its
 * `/admin/api/**` endpoints. Redirects browser requests to the login page and
 * answers API requests with 401.
 */
export function requireSession(req: Request, res: Response, next: NextFunction): void {
  if (req.session && req.session.user) {
    return next();
  }
  // API/XHR clients get the standard error envelope via the centralized handler;
  // browser page requests are redirected to the login screen.
  if (
    req.originalUrl.startsWith('/admin/api') ||
    req.path.startsWith('/api') ||
    req.xhr ||
    req.accepts('json') === 'json'
  ) {
    return next(new UnauthorizedError());
  }
  res.redirect('/admin/login');
}

/**
 * JWT guard for stateless `/api/**` endpoints (Bearer token), mirroring the
 * Spring `JwtAuthenticationFilter`.
 */
export function requireJwt(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or invalid Authorization header'));
  }
  try {
    const payload = verifyToken(authHeader.substring(7));
    (req as Request & { user?: string }).user = payload.sub;
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
}
