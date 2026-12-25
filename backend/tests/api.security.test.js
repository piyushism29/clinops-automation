import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { prisma } from '../src/shared/db/prisma.js';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/shared/utils/jwt.js';

const app = createApp();

const USERS = {
  admin: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Admin User',
    email: 'admin@clinops.local',
    role: 'ADMIN',
    status: 'ACTIVE',
    tokenVersion: 0,
    doctorProfile: null,
  },
  doctor: {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Dr. Aarav Sharma',
    email: 'aarav@clinops.local',
    role: 'DOCTOR',
    status: 'ACTIVE',
    tokenVersion: 0,
    doctorProfile: { id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', specialization: 'Cardiology', department: 'Heart' },
  },
  receptionist: {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Priya Menon',
    email: 'reception@clinops.local',
    role: 'RECEPTIONIST',
    status: 'ACTIVE',
    tokenVersion: 0,
    doctorProfile: null,
  },
};

function mockUserLookup(user) {
  vi.spyOn(prisma.user, 'findUnique').mockResolvedValue(user);
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-1' });
});

describe('Health & Observability Endpoints', () => {
  it('returns 200 on /health/live with security headers and no X-Powered-By', async () => {
    const res = await request(app).get('/health/live');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 200 on /metrics in Prometheus format without leaking PII', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('clinops_http_requests_total');
    expect(res.text).not.toContain('clinops.local');
    expect(res.text).not.toContain('diagnosis');
  });

  it('serves OpenAPI specification JSON', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.paths['/patients']).toBeDefined();
  });
});

describe('Authentication Security', () => {
  it('rejects unauthenticated access to protected routes', async () => {
    const res = await request(app).get('/api/patients');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_MISSING_TOKEN');
  });

  it('rejects malformed JWT tokens', async () => {
    const res = await request(app)
      .get('/api/patients')
      .set('Authorization', 'Bearer not-a-valid-token');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_INVALID_TOKEN');
  });

  it('rejects expired JWT tokens', async () => {
    const expired = jwt.sign(
      { sub: USERS.admin.id, role: 'ADMIN', tv: 0 },
      process.env.JWT_SECRET,
      { expiresIn: -10, issuer: 'clinops-automation', audience: 'clinops-api' },
    );
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_TOKEN_EXPIRED');
  });

  it('rejects revoked JWT when tokenVersion no longer matches', async () => {
    const staleToken = signAccessToken(USERS.admin); // tv: 0
    mockUserLookup({ ...USERS.admin, tokenVersion: 1 });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${staleToken}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_TOKEN_REVOKED');
  });

  it('rejects inactive user accounts', async () => {
    const token = signAccessToken(USERS.receptionist);
    mockUserLookup({ ...USERS.receptionist, status: 'INACTIVE' });
    const res = await request(app)
      .get('/api/patients')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_ACCOUNT_INACTIVE');
  });
});

describe('Backend RBAC Least-Privilege Enforcement', () => {
  it('blocks ADMIN from reading medical records (strict least privilege)', async () => {
    mockUserLookup(USERS.admin);
    const token = signAccessToken(USERS.admin);
    const res = await request(app)
      .get('/api/medical-records')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('AUTH_FORBIDDEN');
  });

  it('blocks RECEPTIONIST from reading medical records', async () => {
    mockUserLookup(USERS.receptionist);
    const token = signAccessToken(USERS.receptionist);
    const res = await request(app)
      .get('/api/medical-records')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('blocks DOCTOR from viewing audit logs and managing users', async () => {
    mockUserLookup(USERS.doctor);
    const token = signAccessToken(USERS.doctor);
    const [auditRes, usersRes] = await Promise.all([
      request(app).get('/api/audit-logs').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/users').set('Authorization', `Bearer ${token}`),
    ]);
    expect(auditRes.status).toBe(403);
    expect(usersRes.status).toBe(403);
  });

  it('blocks DOCTOR from registering patients', async () => {
    mockUserLookup(USERS.doctor);
    const token = signAccessToken(USERS.doctor);
    const res = await request(app)
      .post('/api/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Test Patient',
        dateOfBirth: '1990-01-01',
        gender: 'MALE',
        phone: '+91-90000-00000',
        address: '123 Test Street',
      });
    expect(res.status).toBe(403);
  });

  it('blocks RECEPTIONIST from archiving patients', async () => {
    mockUserLookup(USERS.receptionist);
    const token = signAccessToken(USERS.receptionist);
    const res = await request(app)
      .post('/api/patients/44444444-4444-4444-8444-444444444444/archive')
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Retention policy' });
    expect(res.status).toBe(403);
  });
});

describe('Input Validation & Business Rules', () => {
  it('validates login email and password format', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects conflicting doctor appointment bookings with 409', async () => {
    mockUserLookup(USERS.receptionist);
    const token = signAccessToken(USERS.receptionist);

    vi.spyOn(prisma.patient, 'findUnique').mockResolvedValue({
      id: '44444444-4444-4444-8444-444444444444',
      isArchived: false,
    });
    vi.spyOn(prisma.doctor, 'findUnique').mockResolvedValue({
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      isAvailable: true,
      user: { status: 'ACTIVE' },
    });
    vi.spyOn(prisma, '$transaction').mockImplementation(async (fn) => {
      const tx = {
        appointment: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'existing-1', appointmentTime: '10:00', durationMinutes: 30 },
          ]),
          create: vi.fn(),
        },
      };
      return fn(tx);
    });

    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        patientId: '44444444-4444-4444-8444-444444444444',
        doctorId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        appointmentDate: '2026-12-30',
        appointmentTime: '10:15',
        durationMinutes: 30,
        reason: 'Overlapping check',
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('APPOINTMENT_CONFLICT');
  });

  it('creates a new revision snapshot when a doctor updates a medical record', async () => {
    mockUserLookup(USERS.doctor);
    const token = signAccessToken(USERS.doctor);
    const recId = '55555555-5555-4555-8555-555555555555';

    vi.spyOn(prisma.medicalRecord, 'findUnique').mockResolvedValue({
      id: recId,
      doctorId: USERS.doctor.doctorProfile.id,
      patientId: '44444444-4444-4444-8444-444444444444',
      version: 1,
    });

    const createRevision = vi.fn().mockResolvedValue({ id: 'rev-2', version: 2 });
    const updateRecord = vi.fn().mockResolvedValue({
      id: recId,
      doctorId: USERS.doctor.doctorProfile.id,
      patientId: '44444444-4444-4444-8444-444444444444',
      diagnosis: 'Updated synthetic diagnosis',
      version: 2,
      patient: { dateOfBirth: new Date('1990-01-01') },
      appointment: null,
    });

    vi.spyOn(prisma, '$transaction').mockImplementation(async (fn) =>
      fn({
        medicalRecord: { update: updateRecord },
        medicalRecordRevision: { create: createRevision },
      }),
    );

    const res = await request(app)
      .patch(`/api/medical-records/${recId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        diagnosis: 'Updated synthetic diagnosis',
        changeReason: 'Refined after lab results',
      });

    expect(res.status).toBe(200);
    expect(res.body.record.version).toBe(2);
    expect(createRevision).toHaveBeenCalledTimes(1);
    expect(createRevision.mock.calls[0][0].data.version).toBe(2);
    expect(createRevision.mock.calls[0][0].data.changeReason).toBe('Refined after lab results');
  });

  it('prevents a doctor from reading another doctor’s medical record', async () => {
    mockUserLookup(USERS.doctor);
    const token = signAccessToken(USERS.doctor);
    vi.spyOn(prisma.medicalRecord, 'findUnique').mockResolvedValue({
      id: '66666666-6666-4666-8666-666666666666',
      doctorId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', // Different doctor
      patient: { dateOfBirth: new Date('1990-01-01') },
      appointment: null,
    });

    const res = await request(app)
      .get('/api/medical-records/66666666-6666-4666-8666-666666666666')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('AUTH_FORBIDDEN');
  });
});

describe('Account Registration', () => {
  it('rejects self-registration with ADMIN role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Attempted Admin',
      email: 'hacker@hospital.org',
      password: 'Password123',
      role: 'ADMIN',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects DOCTOR registration without doctorProfile', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Dr. Missing Profile',
      email: 'doc@hospital.org',
      password: 'Password123',
      role: 'DOCTOR',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a RECEPTIONIST account and returns a valid accessToken', async () => {
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
    vi.spyOn(prisma, '$transaction').mockImplementation(async (fn) =>
      fn({
        user: {
          create: vi.fn().mockResolvedValue({ id: '77777777-7777-4777-8777-777777777777' }),
          findUnique: vi.fn().mockResolvedValue({
            id: '77777777-7777-4777-8777-777777777777',
            name: 'New Receptionist',
            email: 'new.reception@hospital.org',
            role: 'RECEPTIONIST',
            status: 'ACTIVE',
            tokenVersion: 0,
            doctorProfile: null,
          }),
        },
      }),
    );

    const res = await request(app).post('/api/auth/register').send({
      name: 'New Receptionist',
      email: 'new.reception@hospital.org',
      password: 'Password123',
      role: 'RECEPTIONIST',
    });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.role).toBe('RECEPTIONIST');
    expect(res.body.user.email).toBe('new.reception@hospital.org');
  });
});
