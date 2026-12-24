import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from './env';

let s3Client: S3Client | null = null;

function getS3Client(): S3Client | null {
  if (env.STORAGE_PROVIDER !== 's3' || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    return null;
  }
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
}

export interface StoredFileResult {
  provider: 'mongo' | 's3';
  storageKey?: string;
  dataBase64?: string;
}

export const fileStorage = {
  isS3Enabled(): boolean {
    return Boolean(getS3Client());
  },

  async uploadBuffer(key: string, buffer: Buffer, mimeType: string): Promise<StoredFileResult> {
    const client = getS3Client();
    if (client) {
      await client.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: key,
          Body: buffer,
          ContentType: mimeType,
        })
      );
      return { provider: 's3', storageKey: key };
    }
    return {
      provider: 'mongo',
      dataBase64: buffer.toString('base64'),
    };
  },

  async readBuffer(doc: { storageProvider?: string; storageKey?: string; dataBase64?: string }): Promise<Buffer> {
    if (doc.storageProvider === 's3' && doc.storageKey) {
      const client = getS3Client();
      if (client) {
        const res = await client.send(
          new GetObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: doc.storageKey,
          })
        );
        const bytes = await res.Body?.transformToByteArray();
        if (bytes) return Buffer.from(bytes);
      }
    }
    return Buffer.from(String(doc.dataBase64 || ''), 'base64');
  },

  async deleteFile(doc: { storageProvider?: string; storageKey?: string }): Promise<void> {
    if (doc.storageProvider === 's3' && doc.storageKey) {
      const client = getS3Client();
      if (client) {
        await client.send(
          new DeleteObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: doc.storageKey,
          })
        );
      }
    }
  },
};

