import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/utils/errors.js';
import { logAudit } from '../../shared/audit/audit.service.js';
import * as repo from './patients.repository.js';

export async function listPatients(query, user) {
  const { search, gender, archived, page, limit } = query;
  const where = {};

  if (archived === 'true') where.isArchived = true;
  else if (archived === 'false') where.isArchived = false;

  if (gender) where.gender = gender;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { patientCode: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Least-privilege enforcement: Doctors only see patients assigned to them.
  if (user.role === 'DOCTOR') {
    if (!user.doctorId) {
      return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    }
    where.AND = [
      {
        OR: [
          { appointments: { some: { doctorId: user.doctorId } } },
          { medicalRecords: { some: { doctorId: user.doctorId } } },
        ],
      },
    ];
  }

  const { items, total } = await repo.findPatients({
    where,
    skip: (page - 1) * limit,
    take: limit,
  });

  // Never leak medical record counts unnecessarily to non-clinical roles; keep administrative counts only.
  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getPatientById(id, user) {
  const patient = await repo.findPatientById(id);
  if (!patient) throw new AppError(404, 'Patient not found', 'PATIENT_NOT_FOUND');

  if (user.role === 'DOCTOR') {
    const allowed = await repo.isDoctorAssignedToPatient(user.doctorId, id);
    if (!allowed) {
      throw new AppError(403, 'You are not authorized to access this patient profile', 'AUTH_FORBIDDEN');
    }
  }

  return patient;
}

export async function createPatient(data, user, req) {
  const patient = await repo.createPatientRecord(data, user.id);

  await logAudit({
    userId: user.id,
    action: 'PATIENT_CREATED',
    resourceType: 'Patient',
    resourceId: patient.id,
    metadata: { patientCode: patient.patientCode },
    req,
  });

  return patient;
}

export async function updatePatient(id, data, user, req) {
  const existing = await repo.findPatientById(id);
  if (!existing) throw new AppError(404, 'Patient not found', 'PATIENT_NOT_FOUND');
  if (existing.isArchived) {
    throw new AppError(409, 'Archived patient profiles cannot be edited until restored', 'PATIENT_ARCHIVED');
  }

  const updated = await repo.updatePatientRecord(id, data);

  await logAudit({
    userId: user.id,
    action: 'PATIENT_UPDATED',
    resourceType: 'Patient',
    resourceId: id,
    metadata: { changedFields: Object.keys(data) },
    req,
  });

  return updated;
}

export async function archivePatient(id, { reason, retentionYears }, user, req) {
  const existing = await repo.findPatientById(id);
  if (!existing) throw new AppError(404, 'Patient not found', 'PATIENT_NOT_FOUND');
  if (existing.isArchived) {
    throw new AppError(409, 'Patient is already archived', 'PATIENT_ALREADY_ARCHIVED');
  }

  let years = retentionYears;
  if (!years) {
    const setting = await prisma.systemSetting.findUnique({ where: { key: 'patient_retention_years' } });
    years = typeof setting?.value === 'number' ? setting.value : 7;
  }

  const now = new Date();
  const retentionUntil = new Date(Date.UTC(now.getUTCFullYear() + years, now.getUTCMonth(), now.getUTCDate()));

  const archived = await repo.archivePatientRecord(id, { reason, retentionUntil });

  await logAudit({
    userId: user.id,
    action: 'PATIENT_ARCHIVED',
    resourceType: 'Patient',
    resourceId: id,
    metadata: { retentionYears: years },
    req,
  });

  return archived;
}

export async function restorePatient(id, user, req) {
  const existing = await repo.findPatientById(id);
  if (!existing) throw new AppError(404, 'Patient not found', 'PATIENT_NOT_FOUND');
  if (!existing.isArchived) {
    throw new AppError(409, 'Patient is not archived', 'PATIENT_NOT_ARCHIVED');
  }

  const restored = await repo.restorePatientRecord(id);

  await logAudit({
    userId: user.id,
    action: 'PATIENT_RESTORED',
    resourceType: 'Patient',
    resourceId: id,
    req,
  });

  return restored;
}
