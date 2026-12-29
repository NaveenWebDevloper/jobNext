import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { connectDb, getDbPoolDiagnostics, isDbConnected } from './core/db';
import { env } from './core/env';
import { globalErrorHandler, notFoundHandler } from './core/errors';
import { openApiSpec } from './docs/openapi';
import { adminRouter } from './modules/admin/admin.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { applicationRouter } from './modules/applications/application.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { authRouter } from './modules/auth/auth.routes';
import { billingRouter } from './modules/billing/billing.routes';
import { paymentRouter, subscriptionRouter } from './modules/billing/subscription.routes';
import { cmsRouter } from './modules/cms/cms.routes';
import { companyRouter } from './modules/companies/company.routes';
import { interviewRouter } from './modules/interviews/interview.routes';
import { jobRouter } from './modules/jobs/job.routes';
import { masterRouter } from './modules/masters/master.routes';
import { messagingRouter } from './modules/messaging/messaging.routes';
import { prepareRouter } from './modules/prepare/prepare.routes';
import { recruiterRouter } from './modules/recruiter/recruiter.routes';
import { recruiterTeamRouter } from './modules/recruiter/team.routes';
import { seoRouter } from './modules/seo/seo.routes';
import { supportRouter } from './modules/support/support.routes';
import { candidateRouter } from './modules/users/candidate.routes';
import { resumeRouter } from './modules/users/resume.routes';
import { userRouter } from './modules/users/user.routes';

export const app = express();

function buildAllowedCorsOrigins(): Set<string> {
  const origins = new Set<string>();
  const candidates = [
    env.APP_URL,
    ...(env.CORS_ORIGINS ? env.CORS_ORIGINS.split(',').map((s) => s.trim()) : []),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '',
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      origins.add(new URL(raw).origin);
    } catch {
      // ignore invalid origin strings
    }
  }
  return origins;
}

const allowedOrigins = buildAllowedCorsOrigins();

app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use(
  cors((req, cb) => {
    const origin = req.headers.origin;
    if (!origin) {
      cb(null, { origin: true, credentials: true });
      return;
    }
    const host = req.headers.host;
    const isSameHost =
      Boolean(host) && (origin === `https://${host}` || origin === `http://${host}`);
    const isLocalDev =
      env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    const isAllowed = isSameHost || isLocalDev || allowedOrigins.has(origin);
    cb(null, { origin: isAllowed, credentials: true });
  })
);
app.use(
  express.json({
    limit: '8mb',
    verify: (req, _res, buf) => {
      if ((req as express.Request).originalUrl?.includes('/payments/webhook')) {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      }
    },
  })
);
app.use(cookieParser());

// Ensure MongoDB is connected on DB-backed API requests (never seed on serverless requests)
app.use('/api', async (req, _res, next) => {
  if (
    req.path === '/health' ||
    req.path === '/openapi.json' ||
    req.path === '/docs' ||
    req.path.startsWith('/docs/') ||
    req.path === '/ai' ||
    req.path.startsWith('/ai/') ||
    req.path.startsWith('/v1/ai/')
  ) {
    next();
    return;
  }
  try {
    await connectDb();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbConnected: isDbConnected(),
    realtimeSocket: env.ENABLE_SOCKET_IO,
    pool: getDbPoolDiagnostics(),
    geminiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

// SEO dynamic sitemap (requires DB connection)
app.use(async (req, res, next) => {
  if (req.path === '/sitemap.xml') {
    try {
      await connectDb();
    } catch {
      // continue to handler
    }
  }
  next();
});
app.use('/', seoRouter);

// OpenAPI / Swagger Docs
app.get('/api/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Modular Monolith v1 API
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/candidate', candidateRouter);
app.use('/api/v1/resumes', resumeRouter);
app.use('/api/v1/recruiter', recruiterRouter);
app.use('/api/v1/recruiters', recruiterTeamRouter);
app.use('/api/v1/companies', companyRouter);
app.use('/api/v1/jobs', jobRouter);
app.use('/api/v1/applications', applicationRouter);
app.use('/api/v1/interviews', interviewRouter);
app.use('/api/v1/messaging', messagingRouter);
app.use('/api/v1/prepare', prepareRouter);
app.use('/api/v1/cms', cmsRouter);
app.use('/api/v1/masters', masterRouter);
app.use('/api/v1/billing', billingRouter);
app.use('/api/v1/subscriptions', subscriptionRouter);
app.use('/api/v1/payments', paymentRouter);
app.use('/api/v1/support', supportRouter);
app.use('/api/v1/audit', auditRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/ai', aiRouter);

// Backward-compatible AI alias
app.use('/api/ai', aiRouter);

app.use('/api/*', notFoundHandler);
app.use(globalErrorHandler);

