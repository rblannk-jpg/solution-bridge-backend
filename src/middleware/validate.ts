import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodType } from 'zod';
import { ValidationError, ErrorDetail } from '../errors/AppError';

type RequestPart = 'body' | 'query' | 'params';

/** Convert a ZodError into the flat `{ field, issue }[]` detail list. */
function toDetails(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length ? issue.path.join('.') : '(root)',
    issue: issue.message,
  }));
}

/**
 * Builds middleware that validates a request part against a Zod schema.
 *
 * On success the parsed (and coerced/stripped) value replaces the original
 * request part, so downstream controllers receive strictly-typed, sanitized
 * input. On failure it forwards a `ValidationError` to the error middleware,
 * yielding a 400 with the standard error envelope.
 */
export function validate<T>(schema: ZodType<T>, part: RequestPart = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      return next(
        new ValidationError('Request validation failed', toDetails(result.error))
      );
    }
    // Reassign the validated value. `query`/`params` are read-only getters on
    // some Express versions, so mutate in place rather than replacing them.
    if (part === 'body') {
      req.body = result.data;
    } else {
      Object.keys(req[part]).forEach((k) => delete (req[part] as Record<string, unknown>)[k]);
      Object.assign(req[part] as Record<string, unknown>, result.data as Record<string, unknown>);
    }
    next();
  };
}
