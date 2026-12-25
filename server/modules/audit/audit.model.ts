import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const AuditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    actorId: { type: String, index: true },
    actorEmail: { type: String, required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, default: 'system', index: true },
    targetId: { type: String },
    target: { type: String, required: true },
    beforeSummary: { type: String },
    afterSummary: { type: String },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    ip: { type: String },
    at: { type: String, required: true, index: true },
    expireAt: { type: Date, default: () => new Date(Date.now() + 365 * 86400000) },
  },
  baseSchemaOptions
);

AuditLogSchema.index({ at: -1 });
AuditLogSchema.index({ targetType: 1, at: -1 });
AuditLogSchema.index({ actorEmail: 1, at: -1 });
AuditLogSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export const AuditLogModel =
  mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);

const PlatformSettingsSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, default: 'singleton' },
    siteName: { type: String, default: 'JobzNext' },
    taglineEn: { type: String, default: 'Andhra Pradesh & Telangana Career Portal' },
    taglineTe: { type: String, default: 'ఆంధ్రప్రదేశ్ & తెలంగాణ ఉద్యోగ వేదిక' },
    supportEmail: { type: String, default: 'contact@jobznext.com' },
    grievanceEmail: { type: String, default: 'grievance@jobznext.com' },
    supportPhone: { type: String, default: '+91 40 4890 1234' },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: { type: String, default: '' },
    otpMode: { type: String, enum: ['mock', 'sms'], default: 'mock' },
    paymentMode: { type: String, enum: ['mock', 'razorpay'], default: 'mock' },
    aiEnabled: { type: Boolean, default: true },
    dpdpConsentText: {
      type: String,
      default: 'By continuing, you consent to JobzNext processing your profile and resume under the DPDP Act.',
    },
    featureFlags: {
      voiceSearch: { type: Boolean, default: true },
      aiResumeParser: { type: Boolean, default: true },
      aiJobDescription: { type: Boolean, default: true },
      aiScamChecker: { type: Boolean, default: true },
      whatsappAlerts: { type: Boolean, default: true },
      overseasModule: { type: Boolean, default: true },
      govtJobsModule: { type: Boolean, default: true },
      walkInModule: { type: Boolean, default: true },
      spokenEnglishCoach: { type: Boolean, default: true },
      paidPlans: { type: Boolean, default: false },
    },
    rbacMatrix: {
      type: Schema.Types.Mixed,
      default: {
        super_admin: ['*'],
        moderator: ['moderation', 'verification', 'support'],
        content_editor: ['content', 'masters'],
        support_agent: ['support', 'users:read'],
        finance: ['payments'],
        sales_manager: ['payments', 'verification'],
      },
    },
  },
  baseSchemaOptions
);

export const PlatformSettingsModel =
  mongoose.models.PlatformSettings || mongoose.model('PlatformSettings', PlatformSettingsSchema);

