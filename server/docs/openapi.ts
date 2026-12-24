export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'JOBZNEXT.COM — MERN Recruitment Marketplace API',
    version: '1.0.0',
    description:
      'Modular Monolith REST API for Job Seekers, Employers, Recruiters, and Super Administrators.',
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Register a jobseeker, employer, or agency account' },
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Login with email/phone and password' },
    },
    '/auth/refresh': {
      post: { tags: ['Auth'], summary: 'Rotate refresh token and issue new access token' },
    },
    '/auth/otp-send': {
      post: { tags: ['Auth'], summary: 'Send 6-digit OTP to mobile or email' },
    },
    '/auth/otp-login': {
      post: { tags: ['Auth'], summary: 'Verify OTP and sign in' },
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Revoke refresh token and clear session cookies' },
    },
    '/auth/logout-all': {
      post: { tags: ['Auth'], summary: 'Revoke all active refresh tokens and sessions' },
    },
    '/candidate/profile': {
      get: { tags: ['Candidate'], summary: 'Get candidate profile and documents', security: [{ bearerAuth: [] }] },
    },
    '/candidate/profile/section': {
      patch: { tags: ['Candidate'], summary: 'Update any candidate profile section', security: [{ bearerAuth: [] }] },
    },
    '/resumes/upload': {
      post: { tags: ['Resumes'], summary: 'Upload PDF/DOC/DOCX resume (multipart)', security: [{ bearerAuth: [] }] },
    },
    '/resumes/{id}': {
      get: { tags: ['Resumes'], summary: 'Download resume with role & privacy checks', security: [{ bearerAuth: [] }] },
      delete: { tags: ['Resumes'], summary: 'Delete resume', security: [{ bearerAuth: [] }] },
    },
    '/jobs': {
      get: { tags: ['Jobs'], summary: 'Search active unexpired jobs with filters & pagination' },
      post: { tags: ['Jobs'], summary: 'Create a job posting', security: [{ bearerAuth: [] }] },
    },
    '/jobs/search': {
      get: { tags: ['Jobs'], summary: 'Search active jobs (keyword/location/experience alias)' },
    },
    '/jobs/{id}': {
      get: { tags: ['Jobs'], summary: 'Get job details by ID or readable slug' },
      patch: { tags: ['Jobs'], summary: 'Update job posting', security: [{ bearerAuth: [] }] },
    },
    '/applications/apply': {
      post: { tags: ['Applications'], summary: 'Submit job application with resume snapshot', security: [{ bearerAuth: [] }] },
    },
    '/applications/mine': {
      get: { tags: ['Applications'], summary: 'List candidate applications', security: [{ bearerAuth: [] }] },
    },
    '/applications/{id}/status': {
      patch: { tags: ['Applications'], summary: 'Update application status with timeline audit', security: [{ bearerAuth: [] }] },
    },
    '/interviews': {
      get: { tags: ['Interviews'], summary: 'List scheduled 1-on-1 interviews', security: [{ bearerAuth: [] }] },
      post: { tags: ['Interviews'], summary: 'Schedule a 1-on-1 candidate interview', security: [{ bearerAuth: [] }] },
    },
    '/interviews/{id}': {
      patch: { tags: ['Interviews'], summary: 'Confirm, reschedule, or record outcome', security: [{ bearerAuth: [] }] },
    },
    '/recruiters': {
      get: { tags: ['Recruiters'], summary: 'List company recruiter team & permissions', security: [{ bearerAuth: [] }] },
      post: { tags: ['Recruiters'], summary: 'Invite recruiter with granular permissions', security: [{ bearerAuth: [] }] },
    },
    '/recruiter/candidates/search': {
      post: { tags: ['Recruiters'], summary: 'Boolean Resdex candidate search', security: [{ bearerAuth: [] }] },
    },
    '/subscriptions/plans': {
      get: { tags: ['Subscriptions'], summary: 'List active employer subscription plans' },
      post: { tags: ['Subscriptions'], summary: 'Create or update plan (Admin)', security: [{ bearerAuth: [] }] },
    },
    '/subscriptions/checkout': {
      post: { tags: ['Subscriptions'], summary: 'Create subscription checkout order', security: [{ bearerAuth: [] }] },
    },
    '/payments/create-order': {
      post: { tags: ['Payments'], summary: 'Create Razorpay / mock payment order with GST', security: [{ bearerAuth: [] }] },
    },
    '/payments/webhook': {
      post: { tags: ['Payments'], summary: 'Idempotent Razorpay payment webhook handler' },
    },
    '/messaging/notifications': {
      get: { tags: ['Messaging'], summary: 'Get user notifications', security: [{ bearerAuth: [] }] },
    },
    '/admin/dashboard': {
      get: { tags: ['Admin'], summary: 'Platform KPIs and analytics', security: [{ bearerAuth: [] }] },
    },
  },
};

