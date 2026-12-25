import mongoose from 'mongoose';
import { closeDb, connectDb } from './db';

// Import all model modules so every schema is registered on mongoose.models
import '../modules/applications/application.model';
import '../modules/audit/audit.model';
import '../modules/auth/passwordReset.model';
import '../modules/auth/refreshToken.model';
import '../modules/billing/billing.model';
import '../modules/cms/cms.model';
import '../modules/companies/company.model';
import '../modules/interviews/interview.model';
import '../modules/jobs/job.model';
import '../modules/masters/master.model';
import '../modules/messaging/messaging.model';
import '../modules/notifications/emailLog.model';
import '../modules/prepare/prepare.model';
import '../modules/recruiter/recruiter.model';
import '../modules/support/support.model';
import '../modules/users/candidateDocument.model';
import '../modules/users/user.model';
import { JobModel } from '../modules/jobs/job.model';

async function syncAllIndexes() {
  await connectDb();
  const modelNames = Object.keys(mongoose.models);
  console.info(`[DB Indexes] Syncing indexes across ${modelNames.length} Mongoose models...`);

  for (const name of modelNames) {
    const model = mongoose.models[name];
    try {
      await model.syncIndexes();
      console.info(`  [OK] ${name}`);
    } catch (err) {
      console.warn(`  [WARN] ${name}:`, err instanceof Error ? err.message : err);
    }
  }

  // Backfill missing expiresAt on legacy jobs so searchJobs uses indexed range queries cleanly.
  const farFuture = '2099-12-31T23:59:59.000Z';
  const backfillRes = await JobModel.updateMany(
    { $or: [{ expiresAt: { $exists: false } }, { expiresAt: '' }, { expiresAt: null }] },
    { $set: { expiresAt: farFuture } }
  );
  if (backfillRes.modifiedCount > 0) {
    console.info(`[DB Indexes] Backfilled expiresAt on ${backfillRes.modifiedCount} legacy job(s).`);
  }

  await closeDb();
  console.info('[DB Indexes] Sync complete.');
}

syncAllIndexes().catch((err) => {
  console.error('[DB Indexes] Failed:', err);
  process.exit(1);
});

