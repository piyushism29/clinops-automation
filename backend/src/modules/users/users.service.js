import { prisma } from '../../shared/db/prisma.js';
import { hashPassword } from '../../shared/utils/password.js';
import { AppError } from '../../shared/utils/errors.js';
import { logAudit } from '../../shared/audit/audit.service.js';

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  doctorProfile: {
    select: {
      id: true,
      specialization: true,
      department: true,
      licenseNumber: true,
      phone: true,
      isAvailable: true,
    },
  },
};

export async function listUsers({ role, status, search, page, limit }) {
  const where = {};
  if (role) where.role = role;
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: SAFE_USER_SELECT,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function listDoctors({ onlyAvailable = false } = {}) {
  const where = {
    user: { status: 'ACTIVE' },
  };
  if (onlyAvailable) where.isAvailable = true;

  return prisma.doctor.findMany({
    where,
    select: {
      id: true,
      specialization: true,
      department: true,
      licenseNumber: true,
      phone: true,
      isAvailable: true,
      user: { select: { id: true, name: true, email: true, status: true } },
    },
    orderBy: { user: { name: 'asc' } },
  });
}

export async function createUser(payload, actorId, req) {
  const email = payload.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, 'A user with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(payload.password);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: payload.name,
        email,
        passwordHash,
        role: payload.role,
        status: 'ACTIVE',
      },
    });

    if (payload.role === 'DOCTOR' && payload.doctorProfile) {
      await tx.doctor.create({
        data: {
          userId: created.id,
          specialization: payload.doctorProfile.specialization,
          department: payload.doctorProfile.department,
          licenseNumber: payload.doctorProfile.licenseNumber,
          phone: payload.doctorProfile.phone || null,
          isAvailable: payload.doctorProfile.isAvailable ?? true,
        },
      });
    }

    return tx.user.findUnique({
      where: { id: created.id },
      select: SAFE_USER_SELECT,
    });
  });

  await logAudit({
    userId: actorId,
    action: 'USER_CREATED',
    resourceType: 'User',
    resourceId: user.id,
    metadata: { role: user.role },
    req,
  });

  return user;
}

export async function updateUser(id, payload, actorId, req) {
  const existing = await prisma.user.findUnique({
    where: { id },
    include: { doctorProfile: true },
  });
  if (!existing) throw new AppError(404, 'User not found', 'NOT_FOUND');

  const updated = await prisma.$transaction(async (tx) => {
    const data = {};
    if (payload.name !== undefined) data.name = payload.name;
    if (payload.role !== undefined) data.role = payload.role;

    if (Object.keys(data).length > 0) {
      await tx.user.update({ where: { id }, data });
    }

    if (payload.doctorProfile && existing.doctorProfile) {
      await tx.doctor.update({
        where: { userId: id },
        data: {
          ...(payload.doctorProfile.specialization !== undefined
            ? { specialization: payload.doctorProfile.specialization }
            : {}),
          ...(payload.doctorProfile.department !== undefined
            ? { department: payload.doctorProfile.department }
            : {}),
          ...(payload.doctorProfile.licenseNumber !== undefined
            ? { licenseNumber: payload.doctorProfile.licenseNumber }
            : {}),
          ...(payload.doctorProfile.phone !== undefined
            ? { phone: payload.doctorProfile.phone }
            : {}),
          ...(payload.doctorProfile.isAvailable !== undefined
            ? { isAvailable: payload.doctorProfile.isAvailable }
            : {}),
        },
      });
    }

    return tx.user.findUnique({ where: { id }, select: SAFE_USER_SELECT });
  });

  await logAudit({
    userId: actorId,
    action: 'USER_UPDATED',
    resourceType: 'User',
    resourceId: id,
    metadata: { changedFields: Object.keys(payload) },
    req,
  });

  return updated;
}

export async function updateUserStatus(id, status, actorId, req) {
  if (id === actorId && status === 'INACTIVE') {
    throw new AppError(400, 'You cannot deactivate your own account', 'SELF_DEACTIVATION_BLOCKED');
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'User not found', 'NOT_FOUND');

  const updated = await prisma.user.update({
    where: { id },
    data: {
      status,
      // Increment tokenVersion when deactivating so active sessions are immediately revoked.
      ...(status === 'INACTIVE' ? { tokenVersion: { increment: 1 } } : {}),
    },
    select: SAFE_USER_SELECT,
  });

  await logAudit({
    userId: actorId,
    action: status === 'ACTIVE' ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    resourceType: 'User',
    resourceId: id,
    metadata: { status },
    req,
  });

  return updated;
}
