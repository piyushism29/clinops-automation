import { z } from 'zod';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');
const timeString = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must use HH:mm 24-hour format');
const statusEnum = z.enum(['SCHEDULED', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW']);

export const createAppointmentSchema = z.object({
  body: z.object({
    patientId: z.string().uuid(),
    doctorId: z.string().uuid(),
    appointmentDate: dateString,
    appointmentTime: timeString,
    durationMinutes: z.coerce.number().int().min(10).max(180).default(30),
    reason: z.string().trim().min(3).max(255),
    notes: z.string().trim().max(1000).optional().nullable(),
  }),
});

export const updateAppointmentSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    doctorId: z.string().uuid().optional(),
    appointmentDate: dateString.optional(),
    appointmentTime: timeString.optional(),
    durationMinutes: z.coerce.number().int().min(10).max(180).optional(),
    reason: z.string().trim().min(3).max(255).optional(),
    notes: z.string().trim().max(1000).optional().nullable(),
    status: statusEnum.optional(),
  }),
});

export const cancelAppointmentSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    reason: z.string().trim().min(3).max(255),
  }),
});

export const appointmentIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});

export const listAppointmentsSchema = z.object({
  query: z.object({
    date: dateString.optional(),
    fromDate: dateString.optional(),
    toDate: dateString.optional(),
    doctorId: z.string().uuid().optional(),
    patientId: z.string().uuid().optional(),
    status: statusEnum.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
});
