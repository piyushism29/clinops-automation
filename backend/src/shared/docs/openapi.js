export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ClinOps Automation API',
    version: '1.0.0',
    description:
      'Secure, modular REST API for ClinOps Automation — Healthcare Patient Management System (M.Tech Dissertation, BITS Pilani).',
  },
  servers: [{ url: '/api', description: 'API Base URL' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/login': { post: { tags: ['Auth'], summary: 'Authenticate user and issue JWT', security: [] } },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Revoke active JWT by incrementing tokenVersion' } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Get current authenticated user profile' } },
    '/auth/change-password': { post: { tags: ['Auth'], summary: 'Change password and rotate token' } },
    '/dashboard': { get: { tags: ['Dashboard'], summary: 'Role-scoped operational summary' } },
    '/users': {
      get: { tags: ['Users'], summary: 'List users (Admin)' },
      post: { tags: ['Users'], summary: 'Create user / doctor account (Admin)' },
    },
    '/users/doctors': { get: { tags: ['Users'], summary: 'List active doctors' } },
    '/users/{id}': { patch: { tags: ['Users'], summary: 'Update user details (Admin)' } },
    '/users/{id}/status': { patch: { tags: ['Users'], summary: 'Activate or deactivate user (Admin)' } },
    '/patients': {
      get: { tags: ['Patients'], summary: 'Search/filter patients (Doctor sees assigned only)' },
      post: { tags: ['Patients'], summary: 'Register new patient with atomic code (Receptionist)' },
    },
    '/patients/{id}': {
      get: { tags: ['Patients'], summary: 'Get patient profile' },
      patch: { tags: ['Patients'], summary: 'Update patient profile (Receptionist)' },
    },
    '/patients/{id}/archive': { post: { tags: ['Patients'], summary: 'Archive patient with retention date (Admin)' } },
    '/patients/{id}/restore': { post: { tags: ['Patients'], summary: 'Restore archived patient (Admin)' } },
    '/appointments': {
      get: { tags: ['Appointments'], summary: 'List appointments (Doctor sees assigned only)' },
      post: { tags: ['Appointments'], summary: 'Book appointment with conflict check (Receptionist)' },
    },
    '/appointments/{id}': {
      get: { tags: ['Appointments'], summary: 'Get appointment details' },
      patch: { tags: ['Appointments'], summary: 'Update/reschedule appointment or status' },
    },
    '/appointments/{id}/cancel': { post: { tags: ['Appointments'], summary: 'Cancel appointment (Receptionist)' } },
    '/medical-records': {
      get: { tags: ['Medical Records'], summary: 'List authored medical records (Doctor only)' },
      post: { tags: ['Medical Records'], summary: 'Create medical record + revision v1 (Doctor only)' },
    },
    '/medical-records/{id}': {
      get: { tags: ['Medical Records'], summary: 'View medical record (Doctor owner only)' },
      patch: { tags: ['Medical Records'], summary: 'Update record & append revision snapshot (Doctor owner only)' },
    },
    '/medical-records/{id}/revisions': {
      get: { tags: ['Medical Records'], summary: 'View immutable revision history (Doctor owner only)' },
    },
    '/audit-logs': { get: { tags: ['Audit'], summary: 'Query audit logs (Admin only)' } },
    '/settings': { get: { tags: ['Settings'], summary: 'Get system settings' } },
    '/settings/{key}': { put: { tags: ['Settings'], summary: 'Update system setting (Admin only)' } },
  },
};
