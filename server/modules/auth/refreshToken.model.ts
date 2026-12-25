import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const RefreshTokenSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    device: { type: String, default: 'Web Browser' },
    ip: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedById: { type: String },
    createdAt: { type: Date, default: () => new Date() },
  },
  baseSchemaOptions
);

RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
RefreshTokenSchema.index({ userId: 1, revokedAt: 1 });

export const RefreshTokenModel =
  mongoose.models.RefreshToken || mongoose.model('RefreshToken', RefreshTokenSchema);

const OtpCodeSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    target: { type: String, required: true, index: true }, // normalized phone or email
    purpose: {
      type: String,
      enum: ['login', 'email_verify', 'mfa', 'phone_verify'],
      default: 'login',
      index: true,
    },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    createdAt: { type: Date, default: () => new Date() },
  },
  baseSchemaOptions
);

OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
OtpCodeSchema.index({ target: 1, purpose: 1, usedAt: 1, expiresAt: 1 });

export const OtpCodeModel =
  mongoose.models.OtpCode || mongoose.model('OtpCode', OtpCodeSchema);

