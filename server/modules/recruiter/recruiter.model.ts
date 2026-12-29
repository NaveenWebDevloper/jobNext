import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const RecruiterFolderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    recruiterUserId: { type: String, required: true },
    name: { type: String, required: true },
    candidateIds: { type: [String], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const RecruiterFolderModel =
  mongoose.models.RecruiterFolder ||
  mongoose.model('RecruiterFolder', RecruiterFolderSchema);

const RecruiterNoteSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    recruiterUserId: { type: String, required: true },
    candidateId: { type: String, required: true, index: true },
    note: { type: String, default: '' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

RecruiterNoteSchema.index({ companyId: 1, candidateId: 1 }, { unique: true });

export const RecruiterNoteModel =
  mongoose.models.RecruiterNote ||
  mongoose.model('RecruiterNote', RecruiterNoteSchema);

const SavedSearchSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    recruiterUserId: { type: String, required: true },
    name: { type: String, required: true },
    filters: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const SavedSearchModel =
  mongoose.models.SavedSearch ||
  mongoose.model('SavedSearch', SavedSearchSchema);

const CandidateViewLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    companyName: { type: String },
    sector: { type: String },
    recruiterUserId: { type: String, required: true },
    candidateId: { type: String, required: true, index: true },
    action: {
      type: String,
      enum: [
        'profile_view',
        'resume_download',
        'contact',
        'shortlist',
        'search_appearance',
        'interest_shared',
        'job_invite',
      ],
      default: 'profile_view',
    },
    keywords: { type: String },
    jobId: { type: String },
    dedupeKey: { type: String, index: true },
    viewedAt: { type: String, default: () => new Date().toISOString(), index: true },
    expireAt: { type: Date, default: () => new Date(Date.now() + 365 * 86400000) },
  },
  baseSchemaOptions
);

CandidateViewLogSchema.index({ candidateId: 1, action: 1, viewedAt: -1 });
CandidateViewLogSchema.index({ companyId: 1, action: 1, viewedAt: -1 });
CandidateViewLogSchema.index({ companyId: 1, viewedAt: -1 });
CandidateViewLogSchema.index({ companyId: 1, candidateId: 1, action: 1 });
CandidateViewLogSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export const CandidateViewLogModel =
  mongoose.models.CandidateViewLog ||
  mongoose.model('CandidateViewLog', CandidateViewLogSchema);

