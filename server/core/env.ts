import dotenv from 'dotenv';

dotenv.config();

function numEnv(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

const isProd = (process.env.NODE_ENV || 'development') === 'production';
const jwtSecret = process.env.JWT_SECRET || 'dev-jobznext-jwt-secret-change-in-prod';
const jwtRefreshSecret =
  process.env.JWT_REFRESH_SECRET || 'dev-jobznext-refresh-secret-change-in-prod';

if (
  isProd &&
  (jwtSecret === 'dev-jobznext-jwt-secret-change-in-prod' ||
    jwtRefreshSecret === 'dev-jobznext-refresh-secret-change-in-prod')
) {
  console.error(
    '[Security Warning] JWT_SECRET / JWT_REFRESH_SECRET are using development defaults in production! Set strong secrets in environment variables.'
  );
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: numEnv(process.env.PORT, 3000),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobznext',
  JWT_SECRET: jwtSecret,
  JWT_REFRESH_SECRET: jwtRefreshSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '14d',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '',
  CORS_ORIGINS: process.env.CORS_ORIGINS || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: numEnv(process.env.SMTP_PORT, 587),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'JobzNext <no-reply@jobznext.com>',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  IS_VERCEL: Boolean(process.env.VERCEL),
  MONGODB_MAX_POOL_SIZE: numEnv(
    process.env.MONGODB_MAX_POOL_SIZE,
    process.env.VERCEL ? 3 : 12
  ),
  MONGODB_MAX_IDLE_MS: numEnv(
    process.env.MONGODB_MAX_IDLE_MS,
    process.env.VERCEL ? 10000 : 60000
  ),
  ENABLE_SOCKET_IO: process.env.ENABLE_SOCKET_IO
    ? process.env.ENABLE_SOCKET_IO === 'true'
    : !process.env.VERCEL,
  LOG_RETENTION_DAYS: Math.max(7, numEnv(process.env.LOG_RETENTION_DAYS, 90)),
  STORAGE_PROVIDER: (process.env.STORAGE_PROVIDER || 'mongo') as 'mongo' | 's3',
  S3_BUCKET: process.env.S3_BUCKET || '',
  S3_REGION: process.env.S3_REGION || 'ap-south-1',
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID || '',
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY || '',
  S3_ENDPOINT: process.env.S3_ENDPOINT || '',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  SMS_PROVIDER: (process.env.SMS_PROVIDER || 'mock') as 'mock' | 'msg91' | 'twilio',
  SMS_API_KEY: process.env.SMS_API_KEY || '',
  SMS_SENDER_ID: process.env.SMS_SENDER_ID || 'JOBZNX',
  WHATSAPP_API_URL: process.env.WHATSAPP_API_URL || '',
  WHATSAPP_API_TOKEN: process.env.WHATSAPP_API_TOKEN || '',
  DEFAULT_USERS: {
    SEEKER_EMAIL: process.env.DEFAULT_SEEKER_EMAIL || 'karthik.seeker@jobznext.com',
    SEEKER_PASSWORD: process.env.DEFAULT_SEEKER_PASSWORD || 'Seeker@2026',
    EMPLOYER_EMAIL: process.env.DEFAULT_EMPLOYER_EMAIL || 'hr@deccantechlabs.jobznext.com',
    EMPLOYER_PASSWORD: process.env.DEFAULT_EMPLOYER_PASSWORD || 'Employer@2026',
    AGENCY_EMAIL: process.env.DEFAULT_AGENCY_EMAIL || 'poster@jobznext.com',
    AGENCY_PASSWORD: process.env.DEFAULT_AGENCY_PASSWORD || 'Agency@2026',
    ADMIN_EMAIL: process.env.DEFAULT_ADMIN_EMAIL || 'super_admin@jobznext.com',
    ADMIN_PASSWORD: process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@2026',
    STAFF_PASSWORD: process.env.DEFAULT_STAFF_PASSWORD || 'Staff@2026',
  },
};

