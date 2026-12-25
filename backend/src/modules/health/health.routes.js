import { Router } from 'express';
import { prisma } from '../../shared/db/prisma.js';
import { registry } from '../../shared/middleware/metrics.js';

const router = Router();

router.get('/health/live', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'clinops-backend', timestamp: new Date().toISOString() });
});

router.get('/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'ready', database: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'not_ready', database: 'disconnected', timestamp: new Date().toISOString() });
  }
});

router.get('/metrics', async (_req, res) => {
  res.set('Content-Type', registry.contentType);
  res.end(await registry.metrics());
});

export default router;
