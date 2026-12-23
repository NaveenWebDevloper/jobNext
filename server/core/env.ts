import dotenv from 'dotenv';

dotenv.config();

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobznext',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-jobznext-jwt-secret-change-in-prod',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev-jobznext-refresh-secret-change-in-prod',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '14d',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'JobzNext <no-reply@jobznext.com>',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  IS_VERCEL: Boolean(process.env.VERCEL),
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

