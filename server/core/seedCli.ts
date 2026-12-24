import { connectDb } from './db';
import { seedIfEmpty } from './seed';

async function run() {
  await connectDb();
  await seedIfEmpty(true);
  console.log('[Seed CLI] Database seed & default credentials sync complete.');
  process.exit(0);
}

run().catch((err) => {
  console.error('[Seed CLI] Failed:', err);
  process.exit(1);
});

