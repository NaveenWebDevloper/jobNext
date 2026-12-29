import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const JobSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    slug: { type: String, unique: true, sparse: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true, index: true },
    title: { type: String, required: true, index: true },
    companyId: { type: String, required: true, index: true },
    companyName: { type: String, required: true },
    companyVerified: { type: Boolean, default: false, index: true },
    companyLogoUrl: { type: String },
    companyLogoInitials: { type: String },
    companyLogoColor: { type: String },
    sector: { type: String, required: true, index: true },
    state: { type: String, enum: ['AP', 'TS'], required: true, index: true },
    district: { type: String, required: true, index: true },
    mandal: { type: String },
    jobType: { type: String, default: 'full-time', index: true },
    workMode: { type: String, default: 'onsite', index: true },
    experienceMin: { type: Number, default: 0, index: true },
    experienceMax: { type: Number, default: 3 },
    salaryMin: { type: Number, default: 0, index: true },
    salaryMax: { type: Number, default: 0 },
    salaryPeriod: { type: String, enum: ['monthly', 'daily', 'yearly'], default: 'monthly' },
    salaryDisclosed: { type: Boolean, default: true },
    qualification: { type: String, default: 'Degree', index: true },
    skills: { type: [String], default: [], index: true },
    description: { type: String, default: '' },
    responsibilities: { type: [String], default: [] },
    openings: { type: Number, default: 1 },
    womenFriendly: { type: Boolean, default: false, index: true },
    isWalkIn: { type: Boolean, default: false, index: true },
    walkInDetails: { type: Schema.Types.Mixed },
    isGovt: { type: Boolean, default: false, index: true },
    isOverseas: { type: Boolean, default: false, index: true },
    overseasCountry: { type: String },
    featured: { type: Boolean, default: false, index: true },
    status: {
      type: String,
      enum: ['active', 'pending_review', 'paused', 'expired', 'draft', 'closed', 'rejected'],
      default: 'active',
      index: true,
    },
    spamSignals: { type: [String], default: [] },
    postedAt: { type: String, default: () => new Date().toISOString(), index: true },
    expiresAt: { type: String },
    geoLocation: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: undefined }, // [lng, lat]
    },
    embedding: { type: [Number], select: false },
    viewsCount: { type: Number, default: 0 },
    applicationsCount: { type: Number, default: 0 },
    savedCount: { type: Number, default: 0 },
    screeningQuestions: { type: [Schema.Types.Mixed], default: [] },
    employerUserId: { type: String, index: true },
  },
  baseSchemaOptions
);

JobSchema.index({ title: 'text', companyName: 'text', description: 'text', skills: 'text' });
JobSchema.index({ status: 1, expiresAt: 1, featured: -1, postedAt: -1 });
JobSchema.index({ status: 1, featured: -1, postedAt: -1 });
JobSchema.index({ status: 1, sector: 1, district: 1, postedAt: -1 });
JobSchema.index({ status: 1, district: 1, postedAt: -1 });
JobSchema.index({ status: 1, state: 1, postedAt: -1 });
JobSchema.index({ status: 1, salaryMax: -1, postedAt: -1 });
JobSchema.index({ status: 1, isWalkIn: 1, postedAt: -1 });
JobSchema.index({ status: 1, isGovt: 1, postedAt: -1 });
JobSchema.index({ status: 1, isOverseas: 1, postedAt: -1 });
JobSchema.index({ district: 1, sector: 1, status: 1 });
JobSchema.index({ companyId: 1, status: 1, postedAt: -1 });
JobSchema.index({ geoLocation: '2dsphere' });

export const JobModel = mongoose.models.Job || mongoose.model('Job', JobSchema);

const WalkInEventSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    titleTe: { type: String },
    companyId: { type: String, index: true },
    companyName: { type: String, required: true },
    verified: { type: Boolean, default: true },
    type: { type: String, default: 'walk-in' },
    district: { type: String, required: true, index: true },
    state: { type: String, enum: ['AP', 'TS'], required: true, index: true },
    venue: { type: String, required: true },
    date: { type: String },
    time: { type: String },
    dateLabel: { type: String },
    timeLabel: { type: String },
    roles: { type: [String], default: [] },
    qualification: { type: String },
    salaryRange: { type: String },
    sector: { type: String },
    salaryLabel: { type: String, default: '' },
    contactPhone: { type: String },
    status: { type: String, default: 'approved' },
    active: { type: Boolean, default: true, index: true },
  },
  baseSchemaOptions
);

export const WalkInEventModel =
  mongoose.models.WalkInEvent || mongoose.model('WalkInEvent', WalkInEventSchema);

const GovtNotificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    titleTe: { type: String },
    department: { type: String, required: true },
    stateScope: { type: String, default: 'All India', index: true },
    state: { type: String },
    vacancies: { type: Number, default: 0 },
    qualification: { type: String, default: '' },
    lastDate: { type: String, required: true },
    updateType: { type: String, default: 'Notification' },
    officialUrl: { type: String, required: true },
    summary: { type: String, default: '' },
    category: { type: String, default: 'State' },
    active: { type: Boolean, default: true, index: true },
  },
  baseSchemaOptions
);

export const GovtNotificationModel =
  mongoose.models.GovtNotification ||
  mongoose.model('GovtNotification', GovtNotificationSchema);

