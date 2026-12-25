import { AppError } from '../utils/errors.js';

export function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'AUTH_MISSING_TOKEN'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, 'You do not have permission to perform this action', 'AUTH_FORBIDDEN'),
      );
    }
    next();
  };
}
