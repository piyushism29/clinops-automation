import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { requireRoles } from '../../shared/middleware/rbac.js';
import { validate } from '../../shared/middleware/validate.js';
import {
  createMedicalRecordSchema,
  updateMedicalRecordSchema,
  recordIdSchema,
  listMedicalRecordsSchema,
} from './medicalRecords.validator.js';
import * as service from './medicalRecords.service.js';

const router = Router();

// Strict least-privilege: ONLY Doctors can access clinical medical records.
router.use(authenticate, requireRoles('DOCTOR'));

router.get(
  '/',
  validate(listMedicalRecordsSchema),
  asyncHandler(async (req, res) => {
    const result = await service.listMedicalRecords(req.query, req.user);
    res.status(200).json(result);
  }),
);

router.get(
  '/:id',
  validate(recordIdSchema),
  asyncHandler(async (req, res) => {
    const record = await service.getMedicalRecordById(req.params.id, req.user, req);
    res.status(200).json({ record });
  }),
);

router.post(
  '/',
  validate(createMedicalRecordSchema),
  asyncHandler(async (req, res) => {
    const record = await service.createMedicalRecord(req.body, req.user, req);
    res.status(201).json({ record });
  }),
);

router.patch(
  '/:id',
  validate(updateMedicalRecordSchema),
  asyncHandler(async (req, res) => {
    const record = await service.updateMedicalRecord(req.params.id, req.body, req.user, req);
    res.status(200).json({ record });
  }),
);

router.get(
  '/:id/revisions',
  validate(recordIdSchema),
  asyncHandler(async (req, res) => {
    const result = await service.getMedicalRecordRevisions(req.params.id, req.user);
    res.status(200).json(result);
  }),
);

export default router;
