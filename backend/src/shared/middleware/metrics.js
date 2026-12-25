import client from 'prom-client';

export const registry = new client.Registry();

registry.setDefaultLabels({
  app: 'clinops-backend',
});

client.collectDefaultMetrics({
  register: registry,
  prefix: 'clinops_',
});

export const httpRequestsTotal = new client.Counter({
  name: 'clinops_http_requests_total',
  help: 'Total HTTP requests processed by route template and status code (no PII)',
  labelNames: ['method', 'route', 'status_code'],
  registers: [registry],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: 'clinops_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

export const httpErrorsTotal = new client.Counter({
  name: 'clinops_http_errors_total',
  help: 'Total HTTP error responses (4xx and 5xx)',
  labelNames: ['method', 'route', 'status_class'],
  registers: [registry],
});

export const activeRequestsGauge = new client.Gauge({
  name: 'clinops_http_active_requests',
  help: 'Number of HTTP requests currently in flight',
  registers: [registry],
});

function resolveRouteLabel(req) {
  if (req.route?.path) {
    const base = req.baseUrl || '';
    const routePath = typeof req.route.path === 'string' ? req.route.path : 'pattern';
    return `${base}${routePath}` || '/';
  }
  return 'unmatched';
}

export function metricsMiddleware(req, res, next) {
  if (req.path === '/metrics') {
    return next();
  }
  activeRequestsGauge.inc();
  const stopTimer = httpRequestDurationSeconds.startTimer();

  res.on('finish', () => {
    activeRequestsGauge.dec();
    const route = resolveRouteLabel(req);
    const statusCode = String(res.statusCode);
    const labels = {
      method: req.method,
      route,
      status_code: statusCode,
    };
    httpRequestsTotal.inc(labels);
    stopTimer(labels);
    if (res.statusCode >= 400) {
      httpErrorsTotal.inc({
        method: req.method,
        route,
        status_class: `${Math.floor(res.statusCode / 100)}xx`,
      });
    }
  });

  next();
}
