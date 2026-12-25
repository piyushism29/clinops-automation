import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { requireRoles } from '../../shared/middleware/rbac.js';
import { validate } from '../../shared/middleware/validate.js';
import {
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
  listUsersSchema,
} from './users.validator.js';
import * as usersService from './users.service.js';

const router = Router();

// All authenticated users may list active doctors (needed for scheduling/filters)
router.get(
  '/doctors',
  authenticate,
  asyncHandler(async (req, res) => {
    const onlyAvailable = req.query.available === 'true';
    const items = await usersService.listDoctors({ onlyAvailable });
    res.status(200).json({ items });
  }),
);

// Admin-only user management endpoints
router.get(
  '/',
  authenticate,
  requireRoles('ADMIN'),
  validate(listUsersSchema),
  asyncHandler(async (req, res) => {
    const result = await usersService.listUsers(req.query);
    res.status(200).json(result);
  }),
);

router.post(
  '/',
  authenticate,
  requireRoles('ADMIN'),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const user = await usersService.createUser(req.body, req.user.id, req);
    res.status(201).json({ user });
  }),
);

router.patch(
  '/:id',
  authenticate,
  requireRoles('ADMIN'),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const user = await usersService.updateUser(req.params.id, req.body, req.user.id, req);
    res.status(200).json({ user });
  }),
);

router.patch(
  '/:id/status',
  authenticate,
  requireRoles('ADMIN'),
  validate(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const user = await usersService.updateUserStatus(req.params.id, req.body.status, req.user.id, req);
    res.status(200).json({ user });
  }),
);

export default router;
