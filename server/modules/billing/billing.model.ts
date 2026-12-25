import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const TransactionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    companyName: { type: String, required: true },
    planName: { type: String, required: true },
    amountInr: { type: Number, required: true },
    gstInr: { type: Number, default: 0 },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    totalInr: { type: Number, required: true },
    status: {
      type: String,
      enum: ['paid', 'pending', 'refunded', 'credit_note_issued'],
      default: 'paid',
      index: true,
    },
    refundStatus: {
      type: String,
      enum: ['none', 'requested', 'approved', 'rejected'],
      default: 'none',
    },
    refundReason: { type: String },
    creditNoteNumber: { type: String },
    invoiceNumber: { type: String, default: '' },
    paymentMode: { type: String, enum: ['mock', 'razorpay'], default: 'mock' },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true, index: true },
    gstin: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  baseSchemaOptions
);

TransactionSchema.index({ companyId: 1, createdAt: -1 });
TransactionSchema.index({ status: 1, createdAt: -1 });

export const TransactionModel =
  mongoose.models.Transaction || mongoose.model('Transaction', TransactionSchema);

const SubscriptionPlanSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    priceInr: { type: Number, required: true, default: 0 },
    validityDays: { type: Number, required: true, default: 30 },
    jobLimit: { type: Number, required: true, default: 3 },
    resumeUnlockCredits: { type: Number, required: true, default: 10 },
    featuredJobsLimit: { type: Number, default: 0 },
    recruiterSeats: { type: Number, default: 1 },
    features: { type: [String], default: [] },
    active: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
    updatedAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const SubscriptionPlanModel =
  mongoose.models.SubscriptionPlan || mongoose.model('SubscriptionPlan', SubscriptionPlanSchema);

const EmployerSubscriptionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    planId: { type: String, required: true },
    planName: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'cancelled'],
      default: 'active',
      index: true,
    },
    startsAt: { type: String, required: true },
    endsAt: { type: String, required: true },
    jobLimit: { type: Number, default: 3 },
    jobsUsed: { type: Number, default: 0 },
    creditsRemaining: { type: Number, default: 10 },
    featuredRemaining: { type: Number, default: 0 },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

EmployerSubscriptionSchema.index({ companyId: 1, status: 1, createdAt: -1 });

export const EmployerSubscriptionModel =
  mongoose.models.EmployerSubscription ||
  mongoose.model('EmployerSubscription', EmployerSubscriptionSchema);

const CrmLeadSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true },
    contactPerson: { type: String, default: '' },
    contactName: { type: String, default: '' },
    phone: { type: String, required: true },
    city: { type: String, default: '' },
    district: { type: String, default: 'Hyderabad' },
    stage: {
      type: String,
      enum: ['new', 'contacted', 'demo_scheduled', 'proposal_sent', 'won', 'lost', 'New', 'Contacted', 'Proposal', 'Won', 'Lost'],
      default: 'new',
      index: true,
    },
    estimatedValueInr: { type: Number, default: 0 },
    ownerEmail: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const CrmLeadModel =
  mongoose.models.CrmLead || mongoose.model('CrmLead', CrmLeadSchema);

