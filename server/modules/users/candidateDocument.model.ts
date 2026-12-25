import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const CandidateDocumentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    companyId: { type: String, index: true },
    docType: { type: String },
    name: { type: String, required: true },
    category: {
      type: String,
      enum: [
        'identity',
        'education',
        'employment',
        'certification',
        'licence',
        'resume',
        'other',
      ],
      default: 'other',
      index: true,
    },
    mimeType: { type: String, required: true },
    sizeKb: { type: Number, required: true },
    storageProvider: { type: String, enum: ['mongo', 's3'], default: 'mongo' },
    storageKey: { type: String },
    dataBase64: { type: String, select: false },
    expiryDate: { type: String },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'pending', 'verified'],
      default: 'unverified',
    },
    sharedWithApplied: { type: Boolean, default: false },
    uploadedAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

CandidateDocumentSchema.index({ userId: 1, uploadedAt: -1 });
CandidateDocumentSchema.index({ companyId: 1, uploadedAt: -1 }, { sparse: true });
CandidateDocumentSchema.index({ category: 1, verificationStatus: 1, uploadedAt: -1 });

export const CandidateDocumentModel =
  mongoose.models.CandidateDocument ||
  mongoose.model('CandidateDocument', CandidateDocumentSchema);

