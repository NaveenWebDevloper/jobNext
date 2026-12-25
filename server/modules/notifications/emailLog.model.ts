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
  },
  baseSchemaOptions
);

export const EmailLogModel =
  mongoose.models.EmailLog || mongoose.model('EmailLog', EmailLogSchema);

