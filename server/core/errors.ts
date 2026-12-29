import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from './env';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'API route not found', code: 'NOT_FOUND' });
}

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  const errObj = (err && typeof err === 'object' ? err : {}) as Record<string, unknown>;

  if (errObj.type === 'entity.too.large' || errObj.status === 413 || errObj.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      error: 'Uploaded payload exceeds the allowed size limit.',
      code: 'PAYLOAD_TOO_LARGE',
    });
    return;
  }

  if (errObj.name === 'MulterError') {
    res.status(400).json({
      error: String(errObj.message || 'Invalid file upload request'),
      code: String(errObj.code || 'UPLOAD_ERROR'),
    });
    return;
  }

  if (err instanceof SyntaxError && errObj.type === 'entity.parse.failed') {
    res.status(400).json({
      error: 'Malformed JSON request body.',
      code: 'INVALID_JSON',
    });
    return;
  }

  if (errObj.code === 11000) {
    res.status(409).json({
      error: 'A record with this unique identifier already exists.',
      code: 'DUPLICATE_KEY',
    });
    return;
  }

  if (errObj.name === 'ValidationError' || errObj.name === 'CastError') {
    res.status(400).json({
      error: String(errObj.message || 'Invalid request data'),
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'Internal server error';
  console.error('[API Error]', err);
  res.status(500).json({
    error: env.NODE_ENV === 'production' ? 'Internal server error' : rawMessage,
    code: 'INTERNAL_ERROR',
  });
}

