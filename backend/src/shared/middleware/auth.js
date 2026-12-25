import { prisma } from '../db/prisma.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication required', 'AUTH_MISSING_TOKEN');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'Authentication token is empty', 'AUTH_MISSING_TOKEN');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'Session expired. Please sign in again.', 'AUTH_TOKEN_EXPIRED');
    }
    throw new AppError(401, 'Invalid authentication token', 'AUTH_INVALID_TOKEN');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      tokenVersion: true,
      doctorProfile: {
        select: { id: true, specialization: true, department: true },
      },
    },
  });

  if (!user || user.status !== 'ACTIVE') {
    throw new AppError(401, 'User account is inactive or no longer exists', 'AUTH_ACCOUNT_INACTIVE');
  }

  if (typeof payload.tv !== 'number' || payload.tv !== user.tokenVersion) {
    throw new AppError(401, 'Session has been revoked. Please sign in again.', 'AUTH_TOKEN_REVOKED');
  }

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    doctorId: user.doctorProfile?.id || null,
    doctorProfile: user.doctorProfile || null,
  };

  next();
});
