import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const EmailLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    toEmail: { type: String, required: true, index: true },
    eventKey: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    status: {
      type: String,
      enum: ['sent', 'skipped', 'failed'],
      default: 'sent',
      index: true,
    },
    providerMessageId: { type: String },
    reason: { type: String },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
    expireAt: { type: Date, default: () => new Date(Date.now() + 90 * 86400000) },
  },
  baseSchemaOptions
);

EmailLogSchema.index({ userId: 1, eventKey: 1, subject: 1, status: 1, createdAt: -1 });
EmailLogSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export const EmailLogModel =
  mongoose.models.EmailLog || mongoose.model('EmailLog', EmailLogSchema);

