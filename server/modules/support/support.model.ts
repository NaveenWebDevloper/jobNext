import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const SupportTicketSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    reporterName: { type: String, default: '' },
    reporterEmail: { type: String, default: '' },
    email: { type: String, default: '' },
    category: {
      type: String,
      enum: ['support', 'fraud_report', 'abuse_report', 'grievance', 'billing'],
      default: 'support',
      index: true,
    },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    targetJobId: { type: String },
    targetCompanyId: { type: String },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'investigating', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      index: true,
    },
    assignedTo: { type: String },
    resolutionNotes: { type: String },
    replies: { type: [Schema.Types.Mixed], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

SupportTicketSchema.index({ status: 1, createdAt: -1 });
SupportTicketSchema.index({ category: 1, status: 1, createdAt: -1 });

export const SupportTicketModel =
  mongoose.models.SupportTicket || mongoose.model('SupportTicket', SupportTicketSchema);

const BlacklistSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    type: {
      type: String,
      enum: ['keyword', 'domain', 'phone', 'gstin'],
      required: true,
      index: true,
    },
    value: { type: String, required: true, unique: true },
    reason: { type: String, default: '' },
    isRegex: { type: Boolean, default: false },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const BlacklistModel =
  mongoose.models.Blacklist || mongoose.model('Blacklist', BlacklistSchema);

