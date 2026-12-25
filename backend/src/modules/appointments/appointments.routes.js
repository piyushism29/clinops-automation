import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { requireRoles } from '../../shared/middleware/rbac.js';
import { validate } from '../../shared/middleware/validate.js';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  cancelAppointmentSchema,
  appointmentIdSchema,
  listAppointmentsSchema,
} from './appointments.validator.js';
import * as appointmentsService from './appointments.service.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requireRoles('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(listAppointmentsSchema),
  asyncHandler(async (req, res) => {
    const result = await appointmentsService.listAppointments(req.query, req.user);
    res.status(200).json(result);
  }),
);

router.get(
  '/:id',
  requireRoles('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(appointmentIdSchema),
  asyncHandler(async (req, res) => {
    const appointment = await appointmentsService.getAppointmentById(req.params.id, req.user);
    res.status(200).json({ appointment });
  }),
);

router.post(
  '/',
  requireRoles('RECEPTIONIST'),
  validate(createAppointmentSchema),
  asyncHandler(async (req, res) => {
    const appointment = await appointmentsService.createAppointment(req.body, req.user, req);
    res.status(201).json({ appointment });
  }),
);

router.patch(
  '/:id',
  requireRoles('RECEPTIONIST', 'DOCTOR'),
  validate(updateAppointmentSchema),
  asyncHandler(async (req, res) => {
    const appointment = await appointmentsService.updateAppointment(req.params.id, req.body, req.user, req);
    res.status(200).json({ appointment });
  }),
);

router.post(
  '/:id/cancel',
  requireRoles('RECEPTIONIST'),
  validate(cancelAppointmentSchema),
  asyncHandler(async (req, res) => {
    const appointment = await appointmentsService.cancelAppointment(req.params.id, req.body.reason, req.user, req);
    res.status(200).json({ appointment });
  }),
);

export default router;
