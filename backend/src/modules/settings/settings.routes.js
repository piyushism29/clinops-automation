import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../shared/db/prisma.js';
import { asyncHandler } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { requireRoles } from '../../shared/middleware/rbac.js';
import { validate } from '../../shared/middleware/validate.js';
import { logAudit } from '../../shared/audit/audit.service.js';

const router = Router();

const updateSettingSchema = z.object({
  params: z.object({
    key: z.enum([
      'clinic_name',
      'clinic_hours',
      'patient_retention_years',
      'max_daily_appointments_per_doctor',
    ]),
  }),
  body: z.object({
    value: z.any(),
  }),
});

router.get(
  '/',
  authenticate,
  asyncHandler(async (_req, res) => {
    const rows = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    const settings = rows.reduce((acc, row) => {
      acc[row.key] = row.value;
      return acc;
    }, {});
    res.status(200).json({ settings, items: rows });
  }),
);

router.put(
  '/:key',
  authenticate,
  requireRoles('ADMIN'),
  validate(updateSettingSchema),
  asyncHandler(async (req, res) => {
    const { key } = req.params;
    const { value } = req.body;

    const updated = await prisma.systemSetting.upsert({
      where: { key },
      update: { value, updatedById: req.user.id },
      create: { key, value, updatedById: req.user.id },
    });

    await logAudit({
      userId: req.user.id,
      action: 'SETTING_UPDATED',
      resourceType: 'SystemSetting',
      resourceId: key,
      req,
    });

    res.status(200).json({ setting: updated });
  }),
);

export default router;
