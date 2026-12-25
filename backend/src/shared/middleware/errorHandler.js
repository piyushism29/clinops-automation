import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
}

export function errorHandler(err, req, res, _next) {
  // Zod validation error fallback
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  }

  // Known Prisma errors
  if (err?.code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'unique field';
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: `A record with this ${target} already exists`,
      },
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Requested record was not found',
      },
    });
  }

  if (err?.code === 'P2003') {
    return res.status(409).json({
      error: {
        code: 'RELATION_CONFLICT',
        message: 'Operation violates a related record constraint',
      },
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  }

  const statusCode = err.isOperational ? err.statusCode : 500;
  const code = err.isOperational ? err.code : 'INTERNAL_SERVER_ERROR';
  const message =
    err.isOperational || env.NODE_ENV !== 'production'
      ? err.message
      : 'An unexpected internal error occurred';

  if (statusCode >= 500) {
    logger.error({ err, method: req.method, path: req.path }, 'Unhandled server error');
  }

  const payload = {
    error: {
      code,
      message,
    },
  };
  if (err.details) {
    payload.error.details = err.details;
  }
  return res.status(statusCode).json(payload);
}
