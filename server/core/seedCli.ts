import { connectDb } from './db';
import { seedIfEmpty } from './seed';
import { seedPartnerCompaniesAndContent } from './seedPartners';

async function run() {
  await connectDb();
  await seedIfEmpty(true);
  await seedPartnerCompaniesAndContent();
  console.log('[Seed CLI] Database seed, partners, and default credentials sync complete.');
  process.exit(0);
}

run().catch((err) => {
  console.error('[Seed CLI] Failed:', err);
  process.exit(1);
});

