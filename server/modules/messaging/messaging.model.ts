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

export const MessageThreadModel =
  mongoose.models.MessageThread || mongoose.model('MessageThread', MessageThreadSchema);

const NotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: { type: String, enum: ['application', 'job', 'system', 'message', 'interview', 'alert', 'promo'], default: 'system' },
    read: { type: Boolean, default: false },
    link: { type: String },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  baseSchemaOptions
);

export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);

