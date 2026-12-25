import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const MessageThreadSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    participantIds: { type: [String], required: true, index: true },
    participantNames: { type: [String], default: [] },
    seekerId: { type: String, index: true },
    seekerName: { type: String },
    employerUserId: { type: String, index: true },
    companyId: { type: String, index: true },
    companyName: { type: String },
    jobId: { type: String },
    jobTitle: { type: String },
    lastMessageAt: { type: String, default: () => new Date().toISOString() },
    messages: { type: [Schema.Types.Mixed], default: [] },
  },
  baseSchemaOptions
);

MessageThreadSchema.index({ participantIds: 1, lastMessageAt: -1 });
MessageThreadSchema.index({ seekerId: 1, lastMessageAt: -1 });
MessageThreadSchema.index({ employerUserId: 1, lastMessageAt: -1 });
MessageThreadSchema.index({ companyId: 1, seekerId: 1, jobId: 1 });

export const MessageThreadModel =
  mongoose.models.MessageThread || mongoose.model('MessageThread', MessageThreadSchema);

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: {
      type: String,
      enum: ['application', 'job', 'system', 'message', 'interview', 'alert', 'promo'],
      default: 'system',
    },
    eventKey: { type: String, index: true },
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    soundCue: { type: String, enum: ['default', 'success', 'alert'], default: 'default' },
    read: { type: Boolean, default: false, index: true },
    readAt: { type: String },
    link: { type: String },
    metadata: { type: Schema.Types.Mixed },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
    expireAt: { type: Date, default: () => new Date(Date.now() + 90 * 86400000) },
  },
  baseSchemaOptions
);

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, read: 1 });
NotificationSchema.index({ userId: 1, 'metadata.dedupeKey': 1, createdAt: -1 });
NotificationSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);

