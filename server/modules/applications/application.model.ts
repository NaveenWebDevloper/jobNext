import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const ApplicationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    jobId: { type: String, required: true, index: true },
    jobTitle: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    companyName: { type: String, required: true },
    seekerId: { type: String, required: true, index: true },
    seekerName: { type: String, required: true },
    seekerPhone: { type: String, default: '' },
    seekerDistrict: { type: String, default: '' },
    seekerSkills: { type: [String], default: [] },
    resumeId: { type: String, default: '' },
    resumeName: { type: String, default: 'Primary Resume' },
    matchScore: { type: Number, default: 75 },
    status: {
      type: String,
      enum: ['applied', 'viewed', 'shortlisted', 'interview', 'selected', 'rejected', 'withdrawn'],
      default: 'applied',
      index: true,
    },
    coverNote: { type: String },
    screeningAnswers: { type: Schema.Types.Mixed },
    interviewSlot: { type: Schema.Types.Mixed },
    interviewSchedule: { type: Schema.Types.Mixed },
    employerNotes: { type: String },
    recruiterRating: { type: Number, min: 1, max: 5 },
    timeline: { type: [Schema.Types.Mixed], default: [] },
    appliedAt: { type: String, default: () => new Date().toISOString(), index: true },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

ApplicationSchema.index({ jobId: 1, seekerId: 1 }, { unique: true });
ApplicationSchema.index({ seekerId: 1, appliedAt: -1 });
ApplicationSchema.index({ companyId: 1, appliedAt: -1 });
ApplicationSchema.index({ companyId: 1, jobId: 1, appliedAt: -1 });
ApplicationSchema.index({ companyId: 1, status: 1, appliedAt: -1 });
ApplicationSchema.index({ jobId: 1, status: 1, appliedAt: -1 });
ApplicationSchema.index({ appliedAt: -1 });

export const ApplicationModel =
  mongoose.models.Application || mongoose.model('Application', ApplicationSchema);

const JobAlertSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    keywords: { type: String, default: '' },
    district: { type: String },
    sector: { type: String },
    frequency: { type: String, enum: ['instant', 'daily', 'weekly'], default: 'daily' },
    channels: { type: Schema.Types.Mixed, default: { email: true, inApp: true, sms: false, whatsapp: true } },
    active: { type: Boolean, default: true },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

JobAlertSchema.index({ userId: 1, createdAt: -1 });
JobAlertSchema.index({ active: 1, frequency: 1 });

export const JobAlertModel =
  mongoose.models.JobAlert || mongoose.model('JobAlert', JobAlertSchema);

