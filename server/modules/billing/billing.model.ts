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
    createdAt: { type: String, default: () => new Date().toISOString(), index: true },
  },
  baseSchemaOptions
);

export const TransactionModel =
  mongoose.models.Transaction || mongoose.model('Transaction', TransactionSchema);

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

