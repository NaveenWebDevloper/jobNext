import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { connectDb, isDbConnected } from './core/db';
import { env } from './core/env';
import { globalErrorHandler, notFoundHandler } from './core/errors';
import { seedIfEmpty } from './core/seed';
import { adminRouter } from './modules/admin/admin.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { applicationRouter } from './modules/applications/application.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { authRouter } from './modules/auth/auth.routes';
import { billingRouter } from './modules/billing/billing.routes';
import { cmsRouter } from './modules/cms/cms.routes';
import { companyRouter } from './modules/companies/company.routes';
import { jobRouter } from './modules/jobs/job.routes';
import { masterRouter } from './modules/masters/master.routes';
import { messagingRouter } from './modules/messaging/messaging.routes';
import { prepareRouter } from './modules/prepare/prepare.routes';
import { recruiterRouter } from './modules/recruiter/recruiter.routes';
import { supportRouter } from './modules/support/support.routes';
import { candidateRouter } from './modules/users/candidate.routes';
import { userRouter } from './modules/users/user.routes';

export const app = express();

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '4mb' }));
app.use(cookieParser());

let seededOnce = false;
let seedInFlight: Promise<void> | null = null;

async function ensureDbAndSeedOnce() {
  await connectDb();
  if (seededOnce) return;
  if (!seedInFlight) {
    seedInFlight = seedIfEmpty()
      .then(() => {
        seededOnce = true;
      })
      .finally(() => {
        seedInFlight = null;
      });
  }
  await seedInFlight;
}

// Ensure MongoDB is connected on API requests and seed at most once per process
app.use('/api', async (req, _res, next) => {
  if (req.path === '/health' || req.path === '/v1/audit/public-config') {
    next();
    return;
  }
  try {
    await ensureDbAndSeedOnce();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbConnected: isDbConnected(),
    geminiConfigured: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

// Modular Monolith v1 API
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/candidate', candidateRouter);
app.use('/api/v1/recruiter', recruiterRouter);
app.use('/api/v1/companies', companyRouter);
app.use('/api/v1/jobs', jobRouter);
app.use('/api/v1/applications', applicationRouter);
app.use('/api/v1/messaging', messagingRouter);
app.use('/api/v1/prepare', prepareRouter);
app.use('/api/v1/cms', cmsRouter);
app.use('/api/v1/masters', masterRouter);
app.use('/api/v1/billing', billingRouter);
app.use('/api/v1/support', supportRouter);
app.use('/api/v1/audit', auditRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/ai', aiRouter);

// Backward-compatible AI alias
app.use('/api/ai', aiRouter);

app.use('/api/*', notFoundHandler);
app.use(globalErrorHandler);

