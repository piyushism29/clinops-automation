import { z } from 'zod';

const genderEnum = z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format');
const bloodGroupEnum = z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

export const createPatientSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150),
    dateOfBirth: dateString,
    gender: genderEnum,
    phone: z.string().trim().min(7).max(30),
    email: z.string().trim().email().max(255).optional().or(z.literal('')).nullable(),
    address: z.string().trim().min(4).max(500),
    bloodGroup: bloodGroupEnum.optional().or(z.literal('')).nullable(),
    emergencyContact: z.string().trim().max(150).optional().nullable(),
  }),
});

export const updatePatientSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    name: z.string().trim().min(2).max(150).optional(),
    dateOfBirth: dateString.optional(),
    gender: genderEnum.optional(),
    phone: z.string().trim().min(7).max(30).optional(),
    email: z.string().trim().email().max(255).optional().or(z.literal('')).nullable(),
    address: z.string().trim().min(4).max(500).optional(),
    bloodGroup: bloodGroupEnum.optional().or(z.literal('')).nullable(),
    emergencyContact: z.string().trim().max(150).optional().nullable(),
  }),
});

export const archivePatientSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    reason: z.string().trim().min(3).max(255),
    retentionYears: z.coerce.number().int().min(1).max(25).optional(),
  }),
});

export const patientIdSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
});

export const listPatientsSchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    gender: genderEnum.optional(),
    archived: z.enum(['true', 'false', 'all']).default('false'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});
