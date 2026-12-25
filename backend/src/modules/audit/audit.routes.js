import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../shared/db/prisma.js';
import { asyncHandler } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';
import { requireRoles } from '../../shared/middleware/rbac.js';
import { validate } from '../../shared/middleware/validate.js';

const router = Router();

const listAuditSchema = z.object({
  query: z.object({
    action: z.string().trim().max(100).optional(),
    resourceType: z.string().trim().max(80).optional(),
    userId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
});

router.get(
  '/',
  authenticate,
  requireRoles('ADMIN'),
  validate(listAuditSchema),
  asyncHandler(async (req, res) => {
    const { action, resourceType, userId, page, limit } = req.query;
    const where = {};
    if (action) where.action = { contains: action, mode: 'insensitive' };
    if (resourceType) where.resourceType = resourceType;
    if (userId) where.userId = userId;

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.status(200).json({
      items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  }),
);

export default router;
