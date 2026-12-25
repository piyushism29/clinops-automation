export class AppError extends Error {
  constructor(statusCode, message, code = 'APP_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function parseDateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00.000Z` : value;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(400, 'Invalid date format', 'INVALID_DATE');
  }
  return d;
}

export function formatDateOnly(date) {
  if (!date) return null;
  return new Date(date).toISOString().slice(0, 10);
}
