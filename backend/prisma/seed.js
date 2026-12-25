import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function validateAdminConfig() {
  const name = (process.env.ADMIN_NAME || 'Clinic Administrator').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be set to a valid email address in .env before seeding.');
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  if (password.length < 8 || !hasUpper || !hasLower || !hasDigit) {
    throw new Error(
      'ADMIN_PASSWORD must be at least 8 characters and include an uppercase letter, lowercase letter, and digit.',
    );
  }

  return { name, email, password };
}

/**
 * Bootstraps the initial Administrator account and default system settings.
 * No demo users, patients, or clinical records are created.
 */
async function main() {
  const { name, email, password } = validateAdminConfig();
  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 12);
  const passwordHash = await bcrypt.hash(password, saltRounds);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
    create: {
      name,
      email,
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  const defaultSettings = [
    { key: 'clinic_name', value: 'ClinOps Medical Centre' },
    { key: 'clinic_hours', value: { open: '09:00', close: '18:00', slotDurationMinutes: 30 } },
    { key: 'patient_retention_years', value: 7 },
    { key: 'max_daily_appointments_per_doctor', value: 16 },
  ];

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: {
        key: setting.key,
        value: setting.value,
        updatedById: admin.id,
      },
    });
  }

  console.info(`Admin account ready: ${admin.email}`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
