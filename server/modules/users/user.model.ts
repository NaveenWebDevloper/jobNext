import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    phone: { type: String, default: '', index: true },
    email: { type: String, default: '', index: true },
    passwordHash: { type: String, select: false },
    googleSub: { type: String, unique: true, sparse: true, index: true },
    authProvider: {
      type: String,
      enum: ['local', 'google', 'otp', 'hybrid'],
      default: 'local',
    },
    avatarUrl: { type: String },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    passwordChangedAt: { type: Date },
    role: {
      type: String,
      enum: ['jobseeker', 'employer', 'agency', 'recruiter', 'admin'],
      required: true,
      index: true,
    },
    adminSubRole: {
      type: String,
      enum: ['super_admin', 'moderator', 'content_editor', 'support_agent', 'finance', 'sales_manager'],
    },
    avatarInitials: { type: String, default: 'JN' },
    avatarColor: { type: String, default: '#275DF5' },
    emailVerified: { type: Boolean, default: true },
    twoFactorEnabled: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
    blocked: { type: Boolean, default: false, index: true },
    blockedReason: { type: String },
    blockedUntil: { type: String },
    language: { type: String, enum: ['en', 'te'], default: 'en' },
    companyId: { type: String, index: true },
    employerTeamRole: { type: String, enum: ['owner', 'recruiter', 'viewer'] },
    profile: { type: Schema.Types.Mixed },
    seekerProfile: { type: Schema.Types.Mixed },
    resumes: { type: [Schema.Types.Mixed], default: [] },
    savedJobIds: { type: [String], default: [] },
    recentlyViewedJobIds: { type: [String], default: [] },
    followedCompanyIds: { type: [String], default: [] },
    consent: {
      type: Schema.Types.Mixed,
      default: { marketingOptIn: true },
    },
    sessions: { type: [Schema.Types.Mixed], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  {
    ...baseSchemaOptions,
    toJSON: {
      virtuals: true,
      transform(_doc, ret: Record<string, unknown>) {
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

UserSchema.index({ role: 1, blocked: 1, 'profile.privacyMode': 1 });
UserSchema.index({ 'profile.skills.name': 1 });
UserSchema.index({ 'profile.currentDistrict': 1, 'profile.experienceYears': 1 });

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);

