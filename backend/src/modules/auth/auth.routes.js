import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/errors.js';
import { validate } from '../../shared/middleware/validate.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { authRateLimiter } from '../../shared/middleware/rateLimit.js';
import { loginSchema, changePasswordSchema, registerSchema } from './auth.validator.js';
import * as authService from './auth.service.js';

const router = Router();

router.post(
  '/register',
  authRateLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req.body, req);
    res.status(201).json(result);
  }),
);

router.post(
  '/login',
  authRateLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body, req);
    res.status(200).json(result);
  }),
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await authService.logout(req.user.id, req);
    res.status(200).json({ message: 'Signed out successfully' });
  }),
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.status(200).json({ user: req.user });
  }),
);

router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.changePassword(req.user.id, req.body, req);
    res.status(200).json({ message: 'Password updated successfully', ...result });
  }),
);

export default router;
