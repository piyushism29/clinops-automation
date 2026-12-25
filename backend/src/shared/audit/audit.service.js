import { prisma } from '../db/prisma.js';
import { logger } from '../utils/logger.js';

/**
 * Records an immutable security/domain audit event.
 * Never store passwords, tokens, raw clinical notes, or diagnoses inside metadata.
 */
export async function logAudit({
  userId = null,
  action,
  resourceType,
  resourceId = null,
  metadata = null,
  req = null,
  db = prisma,
}) {
  try {
    const ipAddress = req
      ? String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').slice(0, 64)
      : null;
    const userAgent = req ? String(req.headers['user-agent'] || '').slice(0, 255) : null;

    await db.auditLog.create({
      data: {
        userId,
        action,
        resourceType,
        resourceId: resourceId ? String(resourceId) : null,
        metadata: metadata || undefined,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });
  } catch (err) {
    logger.error({ err, action, resourceType, resourceId }, 'Failed to write audit log');
  }
}
