import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { requireRoles } from '../../shared/middleware/rbac.js';
import { validate } from '../../shared/middleware/validate.js';
import {
  createPatientSchema,
  updatePatientSchema,
  archivePatientSchema,
  patientIdSchema,
  listPatientsSchema,
} from './patients.validator.js';
import * as patientsService from './patients.service.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requireRoles('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(listPatientsSchema),
  asyncHandler(async (req, res) => {
    const result = await patientsService.listPatients(req.query, req.user);
    res.status(200).json(result);
  }),
);

router.get(
  '/:id',
  requireRoles('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(patientIdSchema),
  asyncHandler(async (req, res) => {
    const patient = await patientsService.getPatientById(req.params.id, req.user);
    res.status(200).json({ patient });
  }),
);

router.post(
  '/',
  requireRoles('RECEPTIONIST'),
  validate(createPatientSchema),
  asyncHandler(async (req, res) => {
    const patient = await patientsService.createPatient(req.body, req.user, req);
    res.status(201).json({ patient });
  }),
);

router.patch(
  '/:id',
  requireRoles('RECEPTIONIST'),
  validate(updatePatientSchema),
  asyncHandler(async (req, res) => {
    const patient = await patientsService.updatePatient(req.params.id, req.body, req.user, req);
    res.status(200).json({ patient });
  }),
);

router.post(
  '/:id/archive',
  requireRoles('ADMIN'),
  validate(archivePatientSchema),
  asyncHandler(async (req, res) => {
    const patient = await patientsService.archivePatient(req.params.id, req.body, req.user, req);
    res.status(200).json({ patient });
  }),
);

router.post(
  '/:id/restore',
  requireRoles('ADMIN'),
  validate(patientIdSchema),
  asyncHandler(async (req, res) => {
    const patient = await patientsService.restorePatient(req.params.id, req.user, req);
    res.status(200).json({ patient });
  }),
);

export default router;
