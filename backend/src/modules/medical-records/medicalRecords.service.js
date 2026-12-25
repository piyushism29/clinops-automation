import { prisma } from '../../shared/db/prisma.js';
import { AppError, formatDateOnly } from '../../shared/utils/errors.js';
import { logAudit } from '../../shared/audit/audit.service.js';

const RECORD_INCLUDE = {
  patient: {
    select: { id: true, patientCode: true, name: true, dateOfBirth: true, gender: true, bloodGroup: true },
  },
  doctor: {
    select: {
      id: true,
      specialization: true,
      department: true,
      user: { select: { id: true, name: true } },
    },
  },
  appointment: {
    select: { id: true, appointmentDate: true, appointmentTime: true, status: true },
  },
};

function serializeRecord(rec) {
  if (!rec) return null;
  return {
    ...rec,
    patient: rec.patient
      ? { ...rec.patient, dateOfBirth: formatDateOnly(rec.patient.dateOfBirth) }
      : undefined,
    appointment: rec.appointment
      ? { ...rec.appointment, appointmentDate: formatDateOnly(rec.appointment.appointmentDate) }
      : null,
  };
}

function assertDoctorIdentity(user) {
  if (user.role !== 'DOCTOR' || !user.doctorId) {
    throw new AppError(403, 'Only authorized doctors can access clinical medical records', 'AUTH_FORBIDDEN');
  }
}

export async function listMedicalRecords(query, user) {
  assertDoctorIdentity(user);

  const { patientId, page, limit } = query;
  const where = {
    doctorId: user.doctorId,
    ...(patientId ? { patientId } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.medicalRecord.findMany({
      where,
      include: RECORD_INCLUDE,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.medicalRecord.count({ where }),
  ]);

  return {
    items: rows.map(serializeRecord),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getMedicalRecordById(id, user, req) {
  assertDoctorIdentity(user);

  const rec = await prisma.medicalRecord.findUnique({
    where: { id },
    include: RECORD_INCLUDE,
  });
  if (!rec) throw new AppError(404, 'Medical record not found', 'RECORD_NOT_FOUND');

  if (rec.doctorId !== user.doctorId) {
    throw new AppError(403, 'You are not authorized to access this medical record', 'AUTH_FORBIDDEN');
  }

  await logAudit({
    userId: user.id,
    action: 'MEDICAL_RECORD_VIEWED',
    resourceType: 'MedicalRecord',
    resourceId: rec.id,
    req,
  });

  return serializeRecord(rec);
}

export async function createMedicalRecord(payload, user, req) {
  assertDoctorIdentity(user);

  const patient = await prisma.patient.findUnique({ where: { id: payload.patientId } });
  if (!patient) throw new AppError(404, 'Patient not found', 'PATIENT_NOT_FOUND');

  // Verify the doctor is assigned to this patient (via appointment or existing record).
  if (payload.appointmentId) {
    const appt = await prisma.appointment.findUnique({ where: { id: payload.appointmentId } });
    if (!appt) throw new AppError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');
    if (appt.doctorId !== user.doctorId) {
      throw new AppError(403, 'Cannot attach record to another doctor’s appointment', 'AUTH_FORBIDDEN');
    }
    if (appt.patientId !== payload.patientId) {
      throw new AppError(400, 'Appointment does not belong to the specified patient', 'APPOINTMENT_PATIENT_MISMATCH');
    }
  } else {
    const assigned = await prisma.appointment.findFirst({
      where: { doctorId: user.doctorId, patientId: payload.patientId },
      select: { id: true },
    });
    if (!assigned) {
      throw new AppError(
        403,
        'Doctors may only create medical records for patients with an assigned appointment',
        'AUTH_FORBIDDEN',
      );
    }
  }

  const record = await prisma.$transaction(async (tx) => {
    const created = await tx.medicalRecord.create({
      data: {
        patientId: payload.patientId,
        doctorId: user.doctorId,
        appointmentId: payload.appointmentId || null,
        symptoms: payload.symptoms || null,
        diagnosis: payload.diagnosis,
        treatmentPlan: payload.treatmentPlan || null,
        notes: payload.notes || null,
        vitalSigns: payload.vitalSigns || undefined,
        version: 1,
      },
      include: RECORD_INCLUDE,
    });

    await tx.medicalRecordRevision.create({
      data: {
        medicalRecordId: created.id,
        version: 1,
        symptoms: created.symptoms,
        diagnosis: created.diagnosis,
        treatmentPlan: created.treatmentPlan,
        notes: created.notes,
        vitalSigns: created.vitalSigns || undefined,
        changeReason: 'Initial record creation',
        editedById: user.id,
      },
    });

    return created;
  });

  // Note: Never store diagnosis/notes in audit log metadata.
  await logAudit({
    userId: user.id,
    action: 'MEDICAL_RECORD_CREATED',
    resourceType: 'MedicalRecord',
    resourceId: record.id,
    metadata: { version: 1, patientId: record.patientId },
    req,
  });

  return serializeRecord(record);
}

export async function updateMedicalRecord(id, payload, user, req) {
  assertDoctorIdentity(user);

  const existing = await prisma.medicalRecord.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Medical record not found', 'RECORD_NOT_FOUND');

  if (existing.doctorId !== user.doctorId) {
    throw new AppError(403, 'You can only update medical records you authored', 'AUTH_FORBIDDEN');
  }

  const nextVersion = existing.version + 1;
  const changedFields = ['symptoms', 'diagnosis', 'treatmentPlan', 'notes', 'vitalSigns'].filter(
    (k) => payload[k] !== undefined,
  );

  const updated = await prisma.$transaction(async (tx) => {
    const rec = await tx.medicalRecord.update({
      where: { id },
      data: {
        ...(payload.symptoms !== undefined ? { symptoms: payload.symptoms } : {}),
        ...(payload.diagnosis !== undefined ? { diagnosis: payload.diagnosis } : {}),
        ...(payload.treatmentPlan !== undefined ? { treatmentPlan: payload.treatmentPlan } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
        ...(payload.vitalSigns !== undefined ? { vitalSigns: payload.vitalSigns } : {}),
        version: nextVersion,
      },
      include: RECORD_INCLUDE,
    });

    await tx.medicalRecordRevision.create({
      data: {
        medicalRecordId: rec.id,
        version: nextVersion,
        symptoms: rec.symptoms,
        diagnosis: rec.diagnosis,
        treatmentPlan: rec.treatmentPlan,
        notes: rec.notes,
        vitalSigns: rec.vitalSigns || undefined,
        changeReason: payload.changeReason,
        editedById: user.id,
      },
    });

    return rec;
  });

  await logAudit({
    userId: user.id,
    action: 'MEDICAL_RECORD_UPDATED',
    resourceType: 'MedicalRecord',
    resourceId: id,
    metadata: { version: nextVersion, changedFields },
    req,
  });

  return serializeRecord(updated);
}

export async function getMedicalRecordRevisions(id, user) {
  assertDoctorIdentity(user);

  const existing = await prisma.medicalRecord.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Medical record not found', 'RECORD_NOT_FOUND');

  if (existing.doctorId !== user.doctorId) {
    throw new AppError(403, 'You are not authorized to view this record history', 'AUTH_FORBIDDEN');
  }

  const items = await prisma.medicalRecordRevision.findMany({
    where: { medicalRecordId: id },
    include: {
      editedBy: { select: { id: true, name: true, role: true } },
    },
    orderBy: { version: 'desc' },
  });

  return { items };
}
