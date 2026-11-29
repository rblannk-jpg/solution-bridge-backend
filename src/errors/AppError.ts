/**
 * Typed application errors.
 *
 * Services and controllers throw these instead of writing status codes directly
 * to the response. The centralized error middleware (`middleware/errorHandler.ts`)
 * translates them into the standard error envelope defined in
 * `.claude/rules/api-conventions.md`:
 *
 *   { success: false, error: { code, message, details? } }
 */

export interface ErrorDetail {
  field: string;
  issue: string;
}

/** Base class for all expected, client-facing errors. */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ErrorDetail[];
  /** Expected errors are safe to surface; unexpected ones are masked as 500. */
  public readonly isOperational = true;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ErrorDetail[]
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace?.(this, new.target);
  }
}

/** 400 — request body / params failed validation. */
export class ValidationError extends AppError {
  constructor(message = 'Request validation failed', details?: ErrorDetail[]) {
    super(400, 'VALIDATION_FAILED', message, details);
  }
}

/** 401 — missing, expired, or invalid credentials. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** 403 — authenticated but not permitted. */
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(403, 'FORBIDDEN', message);
  }
}

/** 404 — target entity does not exist. */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

/** 409 — unique constraint / state conflict. */
export class ConflictError extends AppError {
  constructor(message = 'Resource already exists') {
    super(409, 'CONFLICT', message);
  }
}
