import { z } from 'zod';

const roleEnum = z.enum(['ADMIN', 'DOCTOR', 'RECEPTIONIST']);
const statusEnum = z.enum(['ACTIVE', 'INACTIVE']);

const doctorProfileSchema = z.object({
  specialization: z.string().trim().min(2).max(120),
  department: z.string().trim().min(2).max(120),
  licenseNumber: z.string().trim().min(3).max(80),
  phone: z.string().trim().max(30).optional().nullable(),
  isAvailable: z.boolean().optional(),
});

export const createUserSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().email().max(255),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .max(128)
        .regex(/[A-Z]/, 'Must contain an uppercase letter')
        .regex(/[a-z]/, 'Must contain a lowercase letter')
        .regex(/\d/, 'Must contain a digit'),
      role: roleEnum,
      doctorProfile: doctorProfileSchema.optional(),
    })
    .refine(
      (data) => data.role !== 'DOCTOR' || Boolean(data.doctorProfile),
      {
        message: 'Doctor profile details are required when role is DOCTOR',
        path: ['doctorProfile'],
      },
    ),
});

export const updateUserSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    role: roleEnum.optional(),
    doctorProfile: doctorProfileSchema.partial().optional(),
  }),
});

export const updateStatusSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    status: statusEnum,
  }),
});

export const listUsersSchema = z.object({
  query: z.object({
    role: roleEnum.optional(),
    status: statusEnum.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});
