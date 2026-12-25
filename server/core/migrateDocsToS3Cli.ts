import { closeDb, connectDb } from './db';
import { env } from './env';
import { fileStorage } from './storage';
import { CandidateDocumentModel } from '../modules/users/candidateDocument.model';

/**
 * Migrates embedded base64 documents stored in MongoDB (`storageProvider: 'mongo'`)
 * out to S3 / Cloudflare R2 once S3 credentials are configured, then unsets `dataBase64`
 * to reclaim MongoDB Atlas M0 storage and WiredTiger working set.
 *
 * Usage:
 *   STORAGE_PROVIDER=s3 S3_BUCKET=... S3_ACCESS_KEY_ID=... S3_SECRET_ACCESS_KEY=... npm run db:migrate-docs
 * Optional flags:
 *   --dry-run   Preview matching documents without uploading or modifying MongoDB.
 */
async function run() {
  const dryRun = process.argv.includes('--dry-run');

  if (!dryRun && !fileStorage.isS3Enabled()) {
    console.error(
      '[Migrate Docs] S3/R2 storage is not configured. Set STORAGE_PROVIDER=s3, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY (and S3_ENDPOINT for R2/MinIO) in .env first.'
    );
    process.exit(1);
  }

  await connectDb();

  const cursor = CandidateDocumentModel.find({
    $or: [{ storageProvider: 'mongo' }, { storageProvider: { $exists: false } }],
    dataBase64: { $exists: true, $ne: '' },
  })
    .select('+dataBase64')
    .cursor();

  let scanned = 0;
  let migrated = 0;
  let failed = 0;
  let bytesFreed = 0;

  for await (const doc of cursor) {
    scanned += 1;
    const raw = doc.toObject() as unknown as Record<string, unknown>;
    const id = String(raw.id);
    const userId = String(raw.userId || 'unknown');
    const name = String(raw.name || 'document');
    const mimeType = String(raw.mimeType || 'application/octet-stream');
    const dataBase64 = String(raw.dataBase64 || '');

    if (!dataBase64) continue;
    const buffer = Buffer.from(dataBase64, 'base64');
    const safeName = name.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `documents/${userId}/${id}-${safeName}`;

    if (dryRun) {
      console.info(`[Dry Run] Would migrate ${id} (${buffer.byteLength} bytes) -> ${key}`);
      migrated += 1;
      bytesFreed += buffer.byteLength;
      continue;
    }

    try {
      const stored = await fileStorage.uploadBuffer(key, buffer, mimeType);
      if (stored.provider !== 's3' || !stored.storageKey) {
        throw new Error('Upload did not return S3 storageKey');
      }

      // Verify uploaded object is readable before clearing MongoDB payload
      const verified = await fileStorage.readBuffer({
        storageProvider: 's3',
        storageKey: stored.storageKey,
      });
      if (verified.byteLength !== buffer.byteLength) {
        throw new Error(
          `Verification byte length mismatch (${verified.byteLength} !== ${buffer.byteLength})`
        );
      }

      await CandidateDocumentModel.updateOne(
        { id },
        {
          $set: { storageProvider: 's3', storageKey: stored.storageKey },
          $unset: { dataBase64: '' },
        }
      );

      migrated += 1;
      bytesFreed += dataBase64.length;
      if (migrated % 25 === 0) {
        console.info(`[Migrate Docs] Progress: ${migrated} migrated (${Math.round(bytesFreed / 1024)} KB freed)`);
      }
    } catch (err) {
      failed += 1;
      console.error(
        `[Migrate Docs] Failed ${id} (${name}):`,
        err instanceof Error ? err.message : err
      );
    }
  }

  console.info(
    `[Migrate Docs] Done (${dryRun ? 'DRY RUN' : env.S3_BUCKET}). Scanned=${scanned}, Migrated=${migrated}, Failed=${failed}, ApproxMongoPayloadFreed=${Math.round(bytesFreed / 1024)} KB`
  );

  await closeDb();
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('[Migrate Docs] Fatal error:', err);
  process.exit(1);
});

