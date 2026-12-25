import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const CompanySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    sector: { type: String, required: true, index: true },
    size: { type: String, default: '11-50' },
    state: { type: String, enum: ['AP', 'TS'], required: true, index: true },
    district: { type: String, required: true, index: true },
    address: { type: String, default: '' },
    website: { type: String },
    description: { type: String, default: '' },
    perks: { type: [String], default: [] },
    logoInitials: { type: String, default: 'CO' },
    logoColor: { type: String, default: '#0052CC' },
    logoUrl: { type: String, default: '' },
    rating: { type: Number, default: 4.0 },
    reviewCount: { type: Number, default: 0 },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'needs_info', 'rejected'],
      default: 'pending',
      index: true,
    },
    verificationNotes: { type: String },
    onboardingSubmitted: { type: Boolean, default: false, index: true },
    onboardingSubmittedAt: { type: String },
    verificationDocs: { type: [Schema.Types.Mixed], default: [] },
    gstin: { type: String },
    cin: { type: String },
    pan: { type: String },
    planName: { type: String, default: 'Free Starter' },
    jobCreditsRemaining: { type: Number, default: 2 },
    teamMembers: { type: [Schema.Types.Mixed], default: [] },
    officeLat: { type: Number },
    officeLng: { type: Number },
    geoLocation: {
      type: { type: String, enum: ['Point'] },
      coordinates: { type: [Number], default: undefined },
    },
  },
  baseSchemaOptions
);

CompanySchema.index({ geoLocation: '2dsphere' });
CompanySchema.index({ verificationStatus: 1, name: 1 });
CompanySchema.index({ sector: 1, name: 1 });

export const CompanyModel =
  mongoose.models.Company || mongoose.model('Company', CompanySchema);

