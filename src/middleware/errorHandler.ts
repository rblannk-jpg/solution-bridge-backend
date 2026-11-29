import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { QueryFailedError } from 'typeorm';
import multer from 'multer';
import { AppError, ErrorDetail } from '../errors/AppError';

interface ErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
    traceId?: string;
  };
}

/** PostgreSQL unique-violation SQLSTATE. */
const PG_UNIQUE_VIOLATION = '23505';
/** PostgreSQL foreign-key-violation SQLSTATE. */
const PG_FK_VIOLATION = '23503';

function mapZodError(err: ZodError): { status: number; body: ErrorBody } {
  return {
    status: 400,
    body: {
      success: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed',
        details: err.issues.map((i) => ({
          field: i.path.length ? i.path.join('.') : '(root)',
          issue: i.message,
        })),
      },
    },
  };
}

function mapDbError(err: QueryFailedError): { status: number; code: string; message: string } {
  const pgCode = (err as QueryFailedError & { code?: string }).code;
  if (pgCode === PG_UNIQUE_VIOLATION) {
    return { status: 409, code: 'CONFLICT', message: 'Resource already exists' };
  }
  if (pgCode === PG_FK_VIOLATION) {
    return { status: 400, code: 'FK_VIOLATION', message: 'Related resource does not exist' };
  }
  return { status: 500, code: 'DATABASE_ERROR', message: 'A database error occurred' };
}

/**
 * Centralized error middleware — the single place where errors become HTTP
 * responses. Must be registered LAST, after all routes. Produces the standard
 * error envelope from `.claude/rules/api-conventions.md` and never leaks raw
 * stack traces or database strings to the client.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // `next` is required for Express to recognize this as an error handler.
  _next: NextFunction
): void {
  // A weak per-request trace id derived from timing; correlates logs to clients
  // without pulling in a uuid dependency here.
  const traceId = `${req.method}-${process.hrtime.bigint().toString(36)}`;

  let status = 500;
  let body: ErrorBody = {
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred', traceId },
  };

  if (err instanceof AppError) {
    status = err.statusCode;
    body = {
      success: false,
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    };
  } else if (err instanceof ZodError) {
    const mapped = mapZodError(err);
    status = mapped.status;
    body = mapped.body;
  } else if (err instanceof multer.MulterError) {
    status = 400;
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 5MB size limit'
        : err.message;
    body = {
      success: false,
      error: {
        code: 'VALIDATION_FAILED',
        message,
        details: [{ field: err.field || 'file', issue: message }],
      },
    };
  } else if (err instanceof QueryFailedError) {
    const mapped = mapDbError(err);
    status = mapped.status;
    body = { success: false, error: { code: mapped.code, message: mapped.message, traceId } };
  }

  // Log server-side faults (5xx) with full context; client faults (4xx) are expected.
  if (status >= 500) {
    console.error(`[${traceId}] ${req.method} ${req.originalUrl} →`, err);
  }

  res.status(status).json(body);
}

/** Fallback for unmatched routes — yields a 404 in the standard envelope. */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` },
  });
}
