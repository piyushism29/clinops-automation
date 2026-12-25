import { prisma } from '../../shared/db/prisma.js';
import { verifyPassword, hashPassword } from '../../shared/utils/password.js';
import { signAccessToken } from '../../shared/utils/jwt.js';
import { AppError } from '../../shared/utils/errors.js';
import { logAudit } from '../../shared/audit/audit.service.js';

export async function login({ email, password }, req) {
  const normalizedEmail = email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      doctorProfile: {
        select: { id: true, specialization: true, department: true, licenseNumber: true, isAvailable: true },
      },
    },
  });

  if (!user) {
    await logAudit({
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'Auth',
      metadata: { reason: 'unknown_user' },
      req,
    });
    throw new AppError(401, 'Invalid email or password', 'AUTH_INVALID_CREDENTIALS');
  }

  if (user.status !== 'ACTIVE') {
    await logAudit({
      userId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'Auth',
      resourceId: user.id,
      metadata: { reason: 'inactive_account' },
      req,
    });
    throw new AppError(403, 'Account is deactivated. Contact your administrator.', 'AUTH_ACCOUNT_INACTIVE');
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    await logAudit({
      userId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'Auth',
      resourceId: user.id,
      metadata: { reason: 'invalid_password' },
      req,
    });
    throw new AppError(401, 'Invalid email or password', 'AUTH_INVALID_CREDENTIALS');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const accessToken = signAccessToken(user);

  await logAudit({
    userId: user.id,
    action: 'AUTH_LOGIN_SUCCESS',
    resourceType: 'Auth',
    resourceId: user.id,
    req,
  });

  return {
    accessToken,
    tokenType: 'Bearer',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      doctorId: user.doctorProfile?.id || null,
      doctorProfile: user.doctorProfile || null,
    },
  };
}

export async function logout(userId, req) {
  // Increment tokenVersion to immediately revoke all previously issued JWTs.
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
  await logAudit({
    userId,
    action: 'AUTH_LOGOUT',
    resourceType: 'Auth',
    resourceId: userId,
    req,
  });
}

export async function changePassword(userId, { currentPassword, newPassword }, req) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new AppError(400, 'Current password is incorrect', 'INVALID_PASSWORD');

  const passwordHash = await hashPassword(newPassword);
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, tokenVersion: { increment: 1 } },
    select: { id: true, role: true, tokenVersion: true },
  });

  await logAudit({
    userId,
    action: 'AUTH_PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: userId,
    req,
  });

  const accessToken = signAccessToken(updated);
  return { accessToken, tokenType: 'Bearer' };
}

export async function register({ name, email, password, role, doctorProfile }, req) {
  const normalizedEmail = email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
  }

  if (role === 'DOCTOR' && doctorProfile?.licenseNumber) {
    const existingLicense = await prisma.doctor.findUnique({
      where: { licenseNumber: doctorProfile.licenseNumber },
    });
    if (existingLicense) {
      throw new AppError(409, 'A doctor with this license number already exists', 'LICENSE_EXISTS');
    }
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role,
        status: 'ACTIVE',
      },
    });

    if (role === 'DOCTOR' && doctorProfile) {
      await tx.doctor.create({
        data: {
          userId: created.id,
          specialization: doctorProfile.specialization,
          department: doctorProfile.department,
          licenseNumber: doctorProfile.licenseNumber,
          phone: doctorProfile.phone || null,
          isAvailable: true,
        },
      });
    }

    return tx.user.findUnique({
      where: { id: created.id },
      include: {
        doctorProfile: {
          select: { id: true, specialization: true, department: true, licenseNumber: true, isAvailable: true },
        },
      },
    });
  });

  const accessToken = signAccessToken(user);

  await logAudit({
    userId: user.id,
    action: 'AUTH_USER_REGISTERED',
    resourceType: 'User',
    resourceId: user.id,
    metadata: { role: user.role },
    req,
  });

  return {
    accessToken,
    tokenType: 'Bearer',
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      doctorId: user.doctorProfile?.id || null,
      doctorProfile: user.doctorProfile || null,
    },
  };
}
