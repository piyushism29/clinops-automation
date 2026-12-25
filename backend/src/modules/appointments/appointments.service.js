import { prisma } from '../../shared/db/prisma.js';
import { AppError, formatDateOnly, parseDateOnly } from '../../shared/utils/errors.js';
import { logAudit } from '../../shared/audit/audit.service.js';

const ACTIVE_STATUSES = ['SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED'];

const APPOINTMENT_INCLUDE = {
  patient: {
    select: { id: true, patientCode: true, name: true, phone: true, gender: true },
  },
  doctor: {
    select: {
      id: true,
      specialization: true,
      department: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
  medicalRecord: {
    select: { id: true },
  },
};

function serializeAppointment(appt) {
  if (!appt) return null;
  return {
    ...appt,
    appointmentDate: formatDateOnly(appt.appointmentDate),
    hasMedicalRecord: Boolean(appt.medicalRecord),
    medicalRecord: undefined,
  };
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

async function assertNoOverlap(tx, { doctorId, dateObj, time, durationMinutes, excludeId = null }) {
  const sameDayAppointments = await tx.appointment.findMany({
    where: {
      doctorId,
      appointmentDate: dateObj,
      status: { in: ACTIVE_STATUSES },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, appointmentTime: true, durationMinutes: true },
  });

  const start = toMinutes(time);
  const end = start + durationMinutes;

  for (const existing of sameDayAppointments) {
    const exStart = toMinutes(existing.appointmentTime);
    const exEnd = exStart + existing.durationMinutes;
    if (start < exEnd && end > exStart) {
      throw new AppError(
        409,
        `Doctor already has a conflicting appointment at ${existing.appointmentTime}`,
        'APPOINTMENT_CONFLICT',
      );
    }
  }
}

export async function listAppointments(query, user) {
  const { date, fromDate, toDate, doctorId, patientId, status, page, limit } = query;
  const where = {};

  if (date) {
    where.appointmentDate = parseDateOnly(date);
  } else if (fromDate || toDate) {
    where.appointmentDate = {
      ...(fromDate ? { gte: parseDateOnly(fromDate) } : {}),
      ...(toDate ? { lte: parseDateOnly(toDate) } : {}),
    };
  }

  if (user.role === 'DOCTOR') {
    if (!user.doctorId) {
      return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    }
    where.doctorId = user.doctorId;
  } else if (doctorId) {
    where.doctorId = doctorId;
  }

  if (patientId) where.patientId = patientId;
  if (status) where.status = status;

  const [rows, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      include: APPOINTMENT_INCLUDE,
      orderBy: [{ appointmentDate: 'asc' }, { appointmentTime: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.appointment.count({ where }),
  ]);

  return {
    items: rows.map(serializeAppointment),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getAppointmentById(id, user) {
  const appt = await prisma.appointment.findUnique({
    where: { id },
    include: APPOINTMENT_INCLUDE,
  });
  if (!appt) throw new AppError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');

  if (user.role === 'DOCTOR' && appt.doctorId !== user.doctorId) {
    throw new AppError(403, 'You are not authorized to view this appointment', 'AUTH_FORBIDDEN');
  }

  return serializeAppointment(appt);
}

export async function createAppointment(payload, user, req) {
  const dateObj = parseDateOnly(payload.appointmentDate);

  const [patient, doctor] = await Promise.all([
    prisma.patient.findUnique({ where: { id: payload.patientId } }),
    prisma.doctor.findUnique({ where: { id: payload.doctorId }, include: { user: true } }),
  ]);

  if (!patient) throw new AppError(404, 'Patient not found', 'PATIENT_NOT_FOUND');
  if (patient.isArchived) {
    throw new AppError(409, 'Cannot book an appointment for an archived patient', 'PATIENT_ARCHIVED');
  }
  if (!doctor || doctor.user.status !== 'ACTIVE') {
    throw new AppError(404, 'Active doctor not found', 'DOCTOR_NOT_FOUND');
  }
  if (!doctor.isAvailable) {
    throw new AppError(409, 'Selected doctor is currently unavailable', 'DOCTOR_UNAVAILABLE');
  }

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      await assertNoOverlap(tx, {
        doctorId: payload.doctorId,
        dateObj,
        time: payload.appointmentTime,
        durationMinutes: payload.durationMinutes,
      });

      return tx.appointment.create({
        data: {
          patientId: payload.patientId,
          doctorId: payload.doctorId,
          appointmentDate: dateObj,
          appointmentTime: payload.appointmentTime,
          durationMinutes: payload.durationMinutes,
          status: 'SCHEDULED',
          reason: payload.reason,
          notes: payload.notes || null,
          createdById: user.id,
        },
        include: APPOINTMENT_INCLUDE,
      });
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError(
        409,
        'Doctor already has an appointment booked for that date and time',
        'APPOINTMENT_CONFLICT',
      );
    }
    throw err;
  }

  await logAudit({
    userId: user.id,
    action: 'APPOINTMENT_CREATED',
    resourceType: 'Appointment',
    resourceId: created.id,
    metadata: { date: payload.appointmentDate, time: payload.appointmentTime },
    req,
  });

  return serializeAppointment(created);
}

export async function updateAppointment(id, payload, user, req) {
  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');

  // Doctors may only update status/notes on their own assigned appointments.
  if (user.role === 'DOCTOR') {
    if (existing.doctorId !== user.doctorId) {
      throw new AppError(403, 'You can only update your own appointments', 'AUTH_FORBIDDEN');
    }
    const disallowed = ['doctorId', 'appointmentDate', 'appointmentTime', 'durationMinutes', 'reason'];
    if (disallowed.some((k) => payload[k] !== undefined)) {
      throw new AppError(403, 'Doctors may only update appointment status and notes', 'AUTH_FORBIDDEN');
    }
  }

  if (existing.status === 'CANCELLED' && payload.status && payload.status !== 'CANCELLED') {
    throw new AppError(409, 'Cancelled appointments cannot be reopened. Please create a new booking.', 'INVALID_STATUS_TRANSITION');
  }

  const nextDoctorId = payload.doctorId || existing.doctorId;
  const nextDate = payload.appointmentDate ? parseDateOnly(payload.appointmentDate) : existing.appointmentDate;
  const nextTime = payload.appointmentTime || existing.appointmentTime;
  const nextDuration = payload.durationMinutes || existing.durationMinutes;
  const nextStatus = payload.status || existing.status;

  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      if (ACTIVE_STATUSES.includes(nextStatus)) {
        await assertNoOverlap(tx, {
          doctorId: nextDoctorId,
          dateObj: nextDate,
          time: nextTime,
          durationMinutes: nextDuration,
          excludeId: id,
        });
      }

      return tx.appointment.update({
        where: { id },
        data: {
          ...(payload.doctorId !== undefined ? { doctorId: payload.doctorId } : {}),
          ...(payload.appointmentDate !== undefined ? { appointmentDate: nextDate } : {}),
          ...(payload.appointmentTime !== undefined ? { appointmentTime: payload.appointmentTime } : {}),
          ...(payload.durationMinutes !== undefined ? { durationMinutes: payload.durationMinutes } : {}),
          ...(payload.reason !== undefined ? { reason: payload.reason } : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
          ...(payload.status !== undefined ? { status: payload.status } : {}),
          ...(payload.status === 'CANCELLED' ? { cancelledAt: new Date() } : {}),
        },
        include: APPOINTMENT_INCLUDE,
      });
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError(
        409,
        'Doctor already has an appointment booked for that date and time',
        'APPOINTMENT_CONFLICT',
      );
    }
    throw err;
  }

  await logAudit({
    userId: user.id,
    action: 'APPOINTMENT_UPDATED',
    resourceType: 'Appointment',
    resourceId: id,
    metadata: { changedFields: Object.keys(payload), status: updated.status },
    req,
  });

  return serializeAppointment(updated);
}

export async function cancelAppointment(id, reason, user, req) {
  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Appointment not found', 'APPOINTMENT_NOT_FOUND');

  if (existing.status === 'CANCELLED') {
    throw new AppError(409, 'Appointment is already cancelled', 'ALREADY_CANCELLED');
  }
  if (existing.status === 'COMPLETED') {
    throw new AppError(409, 'Completed appointments cannot be cancelled', 'INVALID_STATUS_TRANSITION');
  }

  const updated = await prisma.appointment.update({
    where: { id },
    data: {
      status: 'CANCELLED',
      cancelReason: reason,
      cancelledAt: new Date(),
    },
    include: APPOINTMENT_INCLUDE,
  });

  await logAudit({
    userId: user.id,
    action: 'APPOINTMENT_CANCELLED',
    resourceType: 'Appointment',
    resourceId: id,
    metadata: { previousStatus: existing.status },
    req,
  });

  return serializeAppointment(updated);
}
