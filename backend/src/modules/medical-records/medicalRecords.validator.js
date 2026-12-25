import { z } from 'zod';

const vitalSignsSchema = z
  .object({
    bp: z.string().trim().max(20).optional(),
    heartRate: z.coerce.number().int().min(20).max(260).optional(),
    tempF: z.coerce.number().min(85).max(115).optional(),
    spo2: z.coerce.number().int().min(50).max(100).optional(),
    weightKg: z.coerce.number().min(0.5).max(400).optional(),
  })
  .optional()
  .nullable();

export const createMedicalRecordSchema = z.object({
  body: z.object({
    patientId: z.string().uuid(),
    appointmentId: z.string().uuid().optional().nullable(),
    symptoms: z.string().trim().max(2000).optional().nullable(),
    diagnosis: z.string().trim().min(3, 'Diagnosis is required').max(2000),
    treatmentPlan: z.string().trim().max(3000).optional().nullable(),
    notes: z.string().trim().max(3000).optional().nullable(),
    vitalSigns: vitalSignsSchema,
  }),
});

export const updateMedicalRecordSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    symptoms: z.string().trim().max(2000).optional().nullable(),
    diagnosis: z.string().trim().min(3).max(2000).optional(),
    treatmentPlan: z.string().trim().max(3000).optional().nullable(),
    notes: z.string().trim().max(3000).optional().nullable(),
    vitalSigns: vitalSignsSchema,
    changeReason: z.string().trim().min(3, 'Please provide a reason for updating this medical record').max(255),
  }),
});

export const recordIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});

export const listMedicalRecordsSchema = z.object({
  query: z.object({
    patientId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});
