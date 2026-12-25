import { z } from 'zod';

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email is required').max(255),
    password: z.string().min(1, 'Password is required').max(128),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Must contain an uppercase letter')
      .regex(/[a-z]/, 'Must contain a lowercase letter')
      .regex(/\d/, 'Must contain a digit'),
  }),
});

const doctorProfileSchema = z.object({
  specialization: z.string().trim().min(2, 'Specialization is required').max(120),
  department: z.string().trim().min(2, 'Department is required').max(120),
  licenseNumber: z.string().trim().min(3, 'License number is required').max(80),
  phone: z.string().trim().max(30).optional().nullable(),
});

export const registerSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
      email: z.string().trim().email('Valid email is required').max(255),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .max(128)
        .regex(/[A-Z]/, 'Must contain an uppercase letter')
        .regex(/[a-z]/, 'Must contain a lowercase letter')
        .regex(/\d/, 'Must contain a digit'),
      role: z.enum(['DOCTOR', 'RECEPTIONIST'], {
        errorMap: () => ({ message: 'Role must be DOCTOR or RECEPTIONIST' }),
      }),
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
