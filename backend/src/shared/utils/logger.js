import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.body.password',
      'req.body.newPassword',
      'req.body.currentPassword',
      'password',
      'passwordHash',
      'token',
      'diagnosis',
      'notes',
    ],
    censor: '[REDACTED]',
  },
  base: { service: 'clinops-backend' },
});
