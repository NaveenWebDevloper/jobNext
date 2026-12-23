import { calculateGstBreakdown } from '../../../src/utils/domainLogic';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { CompanyModel } from '../companies/company.model';
import { CrmLeadModel, TransactionModel } from './billing.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const billingService = {
  async listTransactions(companyId?: string) {
    const query = companyId ? { companyId } : {};
    const items = await TransactionModel.find(query).sort({ createdAt: -1 }).lean();
    return items.map((t) => clean(t as Record<string, unknown>));
  },

  async purchasePlan(
    companyId: string,
    planName: string,
    basePriceInr: number,
    credits: number,
    actor: { id: string; email: string; role: string }
  ) {
    const company = await CompanyModel.findOne({ id: companyId }).lean();
    if (!company) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    const { baseAmount, cgst, sgst, igst, total } = calculateGstBreakdown(basePriceInr, false);
    const id = `txn-${Date.now()}`;
    const invoiceNumber = `INV-JN-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

    const txn = await TransactionModel.create({
      id,
      companyId,
      companyName: String((company as Record<string, unknown>).name),
      planName,
      amountInr: baseAmount,
      cgst,
      sgst,
      igst,
      gstInr: cgst + sgst + igst,
      totalInr: total,
      status: 'paid',
      invoiceNumber,
      createdAt: new Date().toISOString(),
    });

    await CompanyModel.updateOne(
      { id: companyId },
      { $set: { planName }, $inc: { jobCreditsRemaining: credits } }
    );

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'PURCHASE_PLAN',
      targetType: 'billing',
      targetId: id,
      target: `${planName} (₹${total})`,
    });

    return txn.toJSON();
  },

  async updateTransactionRefund(
    id: string,
    action: 'approve_refund' | 'reject_refund' | 'issue_credit_note',
    reason: string | undefined,
    actor: { id: string; email: string; role: string }
  ) {
    const patch: Record<string, unknown> = { refundReason: reason };
    if (action === 'approve_refund') {
      patch.status = 'refunded';
      patch.refundStatus = 'approved';
    } else if (action === 'reject_refund') {
      patch.refundStatus = 'rejected';
    } else if (action === 'issue_credit_note') {
      patch.status = 'credit_note_issued';
      patch.refundStatus = 'approved';
      patch.creditNoteNumber = `CN-JN-${String(Date.now()).slice(-5)}`;
    }

    const updated = await TransactionModel.findOneAndUpdate(
      { id },
      { $set: patch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Transaction not found', 404, 'TXN_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `BILLING_${action.toUpperCase()}`,
      targetType: 'billing',
      targetId: id,
      target: String((updated as Record<string, unknown>).invoiceNumber || id),
      afterSummary: reason,
    });

    return clean(updated as Record<string, unknown>);
  },

  async listLeads() {
    const items = await CrmLeadModel.find().sort({ createdAt: -1 }).lean();
    return items.map((l) => clean(l as Record<string, unknown>));
  },

  async upsertLead(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `lead-${Date.now()}`;
    const doc = await CrmLeadModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_CRM_LEAD',
      targetType: 'crm',
      targetId: id,
      target: String(data.companyName || id),
    });
    return clean(doc as Record<string, unknown>);
  },
};
