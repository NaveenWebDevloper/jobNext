import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const InterviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    applicationId: { type: String, index: true },
    jobId: { type: String, required: true, index: true },
    jobTitle: { type: String, required: true },
    companyId: { type: String, required: true, index: true },
    companyName: { type: String, required: true },
    seekerId: { type: String, required: true, index: true },
    seekerName: { type: String, required: true },
    recruiterId: { type: String, required: true },
    recruiterName: { type: String, default: '' },
    scheduledAt: { type: String, required: true, index: true },
    durationMinutes: { type: Number, default: 30 },
    mode: {
      type: String,
      enum: ['video', 'phone', 'in_person'],
      default: 'video',
    },
    locationOrLink: { type: String, default: '' },
    status: {
      type: String,
      enum: ['scheduled', 'confirmed', 'reschedule_requested', 'completed', 'cancelled'],
      default: 'scheduled',
      index: true,
    },
    outcome: {
      type: String,
      enum: ['pending', 'selected', 'next_round', 'rejected'],
      default: 'pending',
    },
    notes: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

InterviewSchema.index({ seekerId: 1, scheduledAt: 1 });
InterviewSchema.index({ companyId: 1, scheduledAt: 1 });
InterviewSchema.index({ status: 1, scheduledAt: 1 });
InterviewSchema.index({ recruiterId: 1, scheduledAt: 1 });

export const InterviewModel =
  mongoose.models.Interview || mongoose.model('Interview', InterviewSchema);

