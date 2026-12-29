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
    tokensRevokedAt: { type: Date },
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
    avatarColor: { type: String, default: '#0052CC' },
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
    notificationPreferences: {
      type: Schema.Types.Mixed,
      default: {
        inApp: true,
        email: true,
        browserPush: true,
        soundEnabled: true,
        categories: {
          applications: true,
          interviews: true,
          messages: true,
          jobAlerts: true,
          profileViews: true,
          billing: true,
          security: true,
          system: true,
        },
      },
    },
    sessions: { type: [Schema.Types.Mixed], default: [] },
    tourProgress: {
      type: Schema.Types.Mixed,
      default: { completedTours: [], dismissedCoachMarks: [], skippedAll: false },
    },
    lastLoginAt: { type: String },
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

UserSchema.index({ role: 1, blocked: 1, 'profile.privacyMode': 1, 'profile.updatedAt': -1 });
UserSchema.index({ role: 1, adminSubRole: 1, blocked: 1 });
UserSchema.index({ companyId: 1, role: 1, blocked: 1 });
UserSchema.index({ 'profile.skills.name': 1 });
UserSchema.index({ 'profile.currentDistrict': 1, 'profile.experienceYears': 1 });
UserSchema.index({ followedCompanyIds: 1 }, { sparse: true });
UserSchema.index({ savedJobIds: 1 }, { sparse: true });
UserSchema.index({ 'resumes.id': 1 }, { sparse: true });
UserSchema.index({ 'resumes.documentId': 1 }, { sparse: true });
UserSchema.index({ 'resumes.data.publicSlug': 1 }, { sparse: true });
UserSchema.index({ createdAt: -1 });

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);

