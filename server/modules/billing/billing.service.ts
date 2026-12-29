import crypto from 'crypto';
import Razorpay from 'razorpay';
import { calculateGstBreakdown } from '../../../src/utils/domainLogic';
import { ttlCache } from '../../core/cache';
import { env } from '../../core/env';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { CompanyModel } from '../companies/company.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { CandidateViewLogModel } from '../recruiter/recruiter.model';
import {
  CrmLeadModel,
  EmployerSubscriptionModel,
  SubscriptionPlanModel,
  TransactionModel,
} from './billing.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getRazorpayClient(): Razorpay | null {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return null;
  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

const DEFAULT_PLANS = [
  {
    id: 'plan-free',
    code: 'FREE_EMPLOYER',
    name: 'Free Employer',
    description: '3 active jobs · Basic applicant screening & ATS',
    priceInr: 0,
    validityDays: 30,
    jobLimit: 3,
    resumeUnlockCredits: 10,
    featuredJobsLimit: 0,
    recruiterSeats: 1,
    features: ['3 Active Jobs', '10 Resume Credits', 'Standard ATS Kanban'],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'plan-starter',
    code: 'STARTER_EMPLOYER',
    name: 'Starter Employer',
    description: '8 active jobs · 50 resume credits · Walk-in drive tools',
    priceInr: 1999,
    validityDays: 30,
    jobLimit: 8,
    resumeUnlockCredits: 50,
    featuredJobsLimit: 1,
    recruiterSeats: 2,
    features: ['8 Active Jobs', '50 Resume Unlocks', '1 Featured Job Boost', '2 Recruiter Seats'],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'plan-pro',
    code: 'PROFESSIONAL_EMPLOYER',
    name: 'Professional Employer',
    description: '15 active jobs · 120 resume credits · Resdex Boolean search',
    priceInr: 4999,
    validityDays: 90,
    jobLimit: 15,
    resumeUnlockCredits: 120,
    featuredJobsLimit: 3,
    recruiterSeats: 5,
    features: ['15 Active Jobs', '120 Resume Unlocks', '3 Featured Boosts', '5 Recruiter Seats', 'Hiring Analytics'],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'plan-enterprise',
    code: 'ENTERPRISE_EMPLOYER',
    name: 'Enterprise Employer',
    description: 'Unlimited jobs · 500 resume credits · Multi-recruiter & agency',
    priceInr: 14999,
    validityDays: 365,
    jobLimit: 999,
    resumeUnlockCredits: 500,
    featuredJobsLimit: 15,
    recruiterSeats: 25,
    features: ['Unlimited Jobs', '500 Resume Unlocks', '15 Featured Boosts', '25 Recruiter Seats', 'Dedicated Support'],
    active: true,
    sortOrder: 4,
  },
];

let defaultPlansEnsured = false;

async function ensureDefaultPlans() {
  if (defaultPlansEnsured) return;
  const count = await SubscriptionPlanModel.countDocuments();
  if (count === 0) {
    await SubscriptionPlanModel.insertMany(DEFAULT_PLANS).catch(() => {});
  }
  defaultPlansEnsured = true;
}

export const billingService = {
  async listPlans(includeInactive = false) {
    return ttlCache.getOrSet(`billing:plans:${includeInactive ? 'all' : 'active'}`, 120_000, async () => {
      await ensureDefaultPlans();
      const query = includeInactive ? {} : { active: true };
      const items = await SubscriptionPlanModel.find(query).sort({ sortOrder: 1, priceInr: 1 }).lean();
      return items.map((p) => clean(p as Record<string, unknown>));
    });
  },

  async upsertPlan(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `plan-${Date.now()}`;
    const code =
      (data.code as string) ||
      String(data.name || id)
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_');
    const doc = await SubscriptionPlanModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id, code, updatedAt: new Date().toISOString() } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('billing:plans');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_SUBSCRIPTION_PLAN',
      targetType: 'billing',
      targetId: id,
      target: String(data.name || id),
    });

    return clean(doc as Record<string, unknown>);
  },

  async deletePlan(id: string) {
    await SubscriptionPlanModel.findOneAndDelete({ id });
    ttlCache.invalidate('billing:plans');
    return { ok: true };
  },

  async getCompanySubscription(companyId: string) {
    const active = await EmployerSubscriptionModel.findOne({ companyId, status: 'active' })
      .sort({ createdAt: -1 })
      .lean();
    return active ? clean(active as Record<string, unknown>) : null;
  },

  async activateSubscription(
    companyId: string,
    plan: Record<string, unknown>,
    actor?: { id: string; email: string; role: string }
  ) {
    const now = new Date();
    const validityDays = Number(plan.validityDays || 30);
    const endsAt = new Date(now.getTime() + validityDays * 86400000).toISOString();

    await EmployerSubscriptionModel.updateMany(
      { companyId, status: 'active' },
      { $set: { status: 'expired' } }
    );

    const sub = await EmployerSubscriptionModel.create({
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      companyId,
      planId: String(plan.id || 'custom'),
      planName: String(plan.name),
      status: 'active',
      startsAt: now.toISOString(),
      endsAt,
      jobLimit: Number(plan.jobLimit || 10),
      jobsUsed: 0,
      creditsRemaining: Number(plan.resumeUnlockCredits || 10),
      featuredRemaining: Number(plan.featuredJobsLimit || 0),
      createdAt: now.toISOString(),
    });

    await CompanyModel.updateOne(
      { id: companyId },
      {
        $set: { planName: String(plan.name) },
        $inc: { jobCreditsRemaining: Number(plan.resumeUnlockCredits || 10) },
      }
    );

    if (actor) {
      eventBus.emitAudit({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'ACTIVATE_SUBSCRIPTION',
        targetType: 'billing',
        targetId: companyId,
        target: String(plan.name),
      });
    }

    return sub.toJSON();
  },

  async listTransactions(companyId?: string) {
    const query = companyId ? { companyId } : {};
    const items = await TransactionModel.find(query).sort({ createdAt: -1 }).limit(200).lean();
    return items.map((t) => clean(t as Record<string, unknown>));
  },

  async createOrder(payload: {
    companyId: string;
    planId?: string;
    planName?: string;
    basePriceInr?: number;
    credits?: number;
    gstin?: string;
    couponCode?: string;
    isIntraState?: boolean;
  }) {
    await ensureDefaultPlans();
    const company = await CompanyModel.findOne({ id: payload.companyId }).lean();
    if (!company) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    const plan = payload.planId
      ? ((await SubscriptionPlanModel.findOne({ id: payload.planId }).lean()) as Record<string, unknown> | null)
      : null;

    const rawBase = Number(plan ? plan.priceInr : payload.basePriceInr || 0);
    const discountedBase =
      payload.couponCode?.trim().toUpperCase() === 'TELUGU20'
        ? Math.round(rawBase * 0.8)
        : rawBase;

    const isIntra =
      payload.isIntraState ??
      Boolean(payload.gstin && (payload.gstin.startsWith('36') || payload.gstin.startsWith('37')));
    const { baseAmount, cgst, sgst, igst, total } = calculateGstBreakdown(discountedBase, isIntra);

    const rz = getRazorpayClient();
    const receipt = `rcpt_${Date.now()}`;
    let razorpayOrderId = `order_mock_${Date.now()}`;
    let paymentMode: 'mock' | 'razorpay' = 'mock';

    if (rz && total > 0) {
      const order = await rz.orders.create({
        amount: Math.round(total * 100),
        currency: 'INR',
        receipt,
        notes: {
          companyId: payload.companyId,
          planId: String(plan?.id || ''),
          planName: String(plan?.name || payload.planName || 'Employer Plan'),
        },
      });
      razorpayOrderId = order.id;
      paymentMode = 'razorpay';
    }

    const txnId = `txn-${Date.now()}`;
    const invoiceNumber = `INV-JN-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    const txn = await TransactionModel.create({
      id: txnId,
      companyId: payload.companyId,
      companyName: String((company as Record<string, unknown>).name),
      planName: String(plan?.name || payload.planName || 'Employer Plan'),
      amountInr: baseAmount,
      cgst,
      sgst,
      igst,
      gstInr: cgst + sgst + igst,
      totalInr: total,
      status: total === 0 ? 'paid' : 'pending',
      paymentMode,
      razorpayOrderId,
      gstin: payload.gstin || '',
      invoiceNumber,
      createdAt: new Date().toISOString(),
    });

    if (total === 0 && plan) {
      await this.activateSubscription(payload.companyId, plan);
    }

    return {
      mode: paymentMode,
      keyId: env.RAZORPAY_KEY_ID || 'rzp_test_mock',
      orderId: razorpayOrderId,
      amountPaise: Math.round(total * 100),
      currency: 'INR',
      transaction: txn.toJSON(),
      planId: plan?.id,
    };
  },

  async verifyAndCapturePayment(
    payload: {
      orderId: string;
      paymentId?: string;
      signature?: string;
      planId?: string;
    },
    actor: { id: string; email: string; role: string; companyId?: string }
  ) {
    const existingByPayment = payload.paymentId
      ? await TransactionModel.findOne({ razorpayPaymentId: payload.paymentId }).lean()
      : null;
    if (existingByPayment && (existingByPayment as Record<string, unknown>).status === 'paid') {
      if (actor.companyId && String((existingByPayment as Record<string, unknown>).companyId) !== actor.companyId) {
        throw new AppError('Not authorized to access this transaction', 403, 'FORBIDDEN');
      }
      return clean(existingByPayment as Record<string, unknown>);
    }

    const txn = await TransactionModel.findOne({ razorpayOrderId: payload.orderId }).lean();
    if (!txn) throw new AppError('Order transaction not found', 404, 'ORDER_NOT_FOUND');

    const t = txn as Record<string, unknown>;
    if (actor.companyId && String(t.companyId) !== actor.companyId) {
      throw new AppError('Not authorized to verify another company order', 403, 'FORBIDDEN');
    }

    if (t.status === 'paid') {
      return clean(t);
    }

    if (t.paymentMode === 'razorpay') {
      if (!env.RAZORPAY_KEY_SECRET) {
        throw new AppError('Razorpay secret not configured on server', 503, 'PAYMENT_CONFIG_ERROR');
      }
      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${payload.orderId}|${payload.paymentId || ''}`)
        .digest('hex');
      if (!payload.signature || !safeTimingEqual(payload.signature, expected)) {
        throw new AppError('Invalid Razorpay payment signature', 400, 'INVALID_SIGNATURE');
      }
    }

    const updated = await TransactionModel.findOneAndUpdate(
      { id: t.id, status: { $ne: 'paid' } },
      {
        $set: {
          status: 'paid',
          razorpayPaymentId: payload.paymentId || `pay_mock_${Date.now()}`,
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      const already = await TransactionModel.findOne({ id: t.id }).lean();
      return clean((already || t) as Record<string, unknown>);
    }

    const plan = payload.planId
      ? ((await SubscriptionPlanModel.findOne({ id: payload.planId }).lean()) as Record<string, unknown> | null)
      : ((await SubscriptionPlanModel.findOne({ name: String(t.planName) }).lean()) as Record<string, unknown> | null);

    if (plan) {
      await this.activateSubscription(String(t.companyId), plan, actor);
    }

    const updatedObj = clean(updated as Record<string, unknown>);
    const companyRecipientIds = await notificationService.getCompanyRecipientIds(String(t.companyId));
    const financeAdminIds = await notificationService.getAdminRecipientIds(['finance']);
    await Promise.allSettled([
      notificationService.notifyUsers({
        userIds: companyRecipientIds,
        eventKey: 'billing.payment_captured',
        category: 'billing',
        type: 'system',
        priority: 'high',
        soundCue: 'success',
        title: `Payment Successful: ${t.planName}`,
        body: `Invoice ${t.invoiceNumber} (₹${t.totalInr}) paid and plan activated.`,
        link: '/employer/billing',
        email: emailTemplates.paymentReceipt({
          companyName: String(t.companyName || 'Company'),
          planName: String(t.planName || 'Plan'),
          invoiceNumber: String(t.invoiceNumber || ''),
          amountInr: Number(t.amountInr || 0),
          gstInr: Number(t.gstInr || 0),
          totalInr: Number(t.totalInr || 0),
        }),
      }),
      financeAdminIds.length > 0
        ? notificationService.notifyUsers({
            userIds: financeAdminIds,
            eventKey: 'admin.payment_received',
            category: 'billing',
            type: 'system',
            title: `Payment Received: ₹${t.totalInr}`,
            body: `${t.companyName} purchased ${t.planName} (${t.invoiceNumber}).`,
            link: '/admin/payments',
          })
        : Promise.resolve(),
    ]);

    return updatedObj;
  },

  async handleWebhook(rawBody: string, signatureHeader?: string) {
    if (env.RAZORPAY_WEBHOOK_SECRET) {
      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      if (!signatureHeader || !safeTimingEqual(signatureHeader, expected)) {
        throw new AppError('Invalid Razorpay webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
      }
    } else if (env.NODE_ENV === 'production') {
      throw new AppError('Razorpay webhook secret is not configured', 503, 'WEBHOOK_SECRET_MISSING');
    }

    let event: {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    } = {};
    try {
      event = JSON.parse(rawBody || '{}');
    } catch {
      throw new AppError('Malformed Razorpay webhook payload', 400, 'INVALID_JSON');
    }
    const paymentEntity = event.payload?.payment?.entity;
    const paymentId = paymentEntity?.id;
    const orderId = paymentEntity?.order_id;

    if (event.event === 'payment.captured' && orderId && paymentId) {
      // Idempotency check
      const alreadyProcessed = await TransactionModel.findOne({ razorpayPaymentId: paymentId }).lean();
      if (alreadyProcessed) {
        return { ok: true, idempotent: true };
      }
      const txn = await TransactionModel.findOneAndUpdate(
        { razorpayOrderId: orderId, status: { $ne: 'paid' } },
        { $set: { status: 'paid', razorpayPaymentId: paymentId } },
        { new: true }
      ).lean();

      if (txn) {
        const t = txn as Record<string, unknown>;
        const plan = (await SubscriptionPlanModel.findOne({ name: String(t.planName) }).lean()) as
          | Record<string, unknown>
          | null;
        if (plan) {
          await this.activateSubscription(String(t.companyId), plan);
        }
        const companyRecipientIds = await notificationService.getCompanyRecipientIds(String(t.companyId));
        await notificationService.notifyUsers({
          userIds: companyRecipientIds,
          eventKey: 'billing.payment_captured',
          category: 'billing',
          type: 'system',
          priority: 'high',
          soundCue: 'success',
          title: `Payment Captured: ${t.planName}`,
          body: `Invoice ${t.invoiceNumber} (₹${t.totalInr}) confirmed.`,
          link: '/employer/billing',
          email: emailTemplates.paymentReceipt({
            companyName: String(t.companyName || 'Company'),
            planName: String(t.planName || 'Plan'),
            invoiceNumber: String(t.invoiceNumber || ''),
            amountInr: Number(t.amountInr || 0),
            gstInr: Number(t.gstInr || 0),
            totalInr: Number(t.totalInr || 0),
          }),
        });
      }
    }

    return { ok: true };
  },

  async purchasePlan(
    companyId: string,
    planName: string,
    basePriceInr: number,
    credits: number,
    actor: { id: string; email: string; role: string },
    planId?: string
  ) {
    const company = await CompanyModel.findOne({ id: companyId }).lean();
    if (!company) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    const matchedPlan =
      actor.role !== 'admin'
        ? ((await SubscriptionPlanModel.findOne(
            planId ? { id: planId, active: true } : { name: planName, active: true }
          ).lean()) as Record<string, unknown> | null)
        : null;
    const effectiveName = matchedPlan ? String(matchedPlan.name) : planName;
    const effectivePrice = matchedPlan ? Number(matchedPlan.priceInr || 0) : basePriceInr;
    const effectiveCredits = matchedPlan ? Number(matchedPlan.resumeUnlockCredits || credits) : credits;

    const { baseAmount, cgst, sgst, igst, total } = calculateGstBreakdown(effectivePrice, false);
    const id = `txn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const invoiceNumber = `INV-JN-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

    const txn = await TransactionModel.create({
      id,
      companyId,
      companyName: String((company as Record<string, unknown>).name),
      planName: effectiveName,
      amountInr: baseAmount,
      cgst,
      sgst,
      igst,
      gstInr: cgst + sgst + igst,
      totalInr: total,
      status: 'paid',
      paymentMode: 'mock',
      invoiceNumber,
      createdAt: new Date().toISOString(),
    });

    await CompanyModel.updateOne(
      { id: companyId },
      { $set: { planName: effectiveName }, $inc: { jobCreditsRemaining: effectiveCredits } }
    );

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'PURCHASE_PLAN',
      targetType: 'billing',
      targetId: id,
      target: `${effectiveName} (₹${total})`,
    });

    const companyRecipientIds = await notificationService.getCompanyRecipientIds(companyId, actor.id);
    await notificationService.notifyUsers({
      userIds: companyRecipientIds,
      eventKey: 'billing.payment_captured',
      category: 'billing',
      type: 'system',
      priority: 'high',
      soundCue: 'success',
      title: `Plan Activated: ${effectiveName}`,
      body: `Invoice ${invoiceNumber} for ₹${total} processed.`,
      link: '/employer/billing',
      email: emailTemplates.paymentReceipt({
        companyName: String((company as Record<string, unknown>).name || 'Company'),
        planName: effectiveName,
        invoiceNumber,
        amountInr: baseAmount,
        gstInr: cgst + sgst + igst,
        totalInr: total,
      }),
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

    const updatedObj = clean(updated as Record<string, unknown>);
    const companyRecipientIds = await notificationService.getCompanyRecipientIds(
      String(updatedObj.companyId || '')
    );
    if (companyRecipientIds.length > 0) {
      const actionTitle =
        action === 'approve_refund'
          ? 'Refund Approved'
          : action === 'issue_credit_note'
            ? 'Credit Note Issued'
            : 'Refund Request Update';
      await notificationService.notifyUsers({
        userIds: companyRecipientIds,
        eventKey: 'billing.refund_updated',
        category: 'billing',
        type: 'system',
        priority: 'high',
        soundCue: action === 'reject_refund' ? 'alert' : 'success',
        title: `${actionTitle}: ${updatedObj.invoiceNumber || id}`,
        body: reason ? `${actionTitle} — ${reason}` : `Billing update for ${updatedObj.planName}.`,
        link: '/employer/billing',
        email: emailTemplates.refundOrCancellation({
          companyName: String(updatedObj.companyName || 'Company'),
          title: actionTitle,
          message: `Your transaction ${updatedObj.invoiceNumber || id} (${updatedObj.planName}) was updated to ${updatedObj.status}.`,
          reason,
          creditNoteNumber: updatedObj.creditNoteNumber ? String(updatedObj.creditNoteNumber) : undefined,
        }),
      });
    }

    return updatedObj;
  },

  async cancelSubscription(companyId: string, actor: { id: string; email: string; role: string }) {
    const updated = await EmployerSubscriptionModel.findOneAndUpdate(
      { companyId, status: 'active' },
      { $set: { status: 'cancelled' } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('No active subscription found', 404, 'SUBSCRIPTION_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'CANCEL_SUBSCRIPTION',
      targetType: 'billing',
      targetId: companyId,
      target: String((updated as Record<string, unknown>).planName || companyId),
    });

    const companyRecipientIds = await notificationService.getCompanyRecipientIds(companyId, actor.id);
    const comp = await CompanyModel.findOne({ id: companyId }).select('name').lean();
    const compName = String((comp as Record<string, unknown> | null)?.name || companyId);
    const planName = String((updated as Record<string, unknown>).planName || 'Employer Plan');
    await notificationService.notifyUsers({
      userIds: companyRecipientIds,
      eventKey: 'billing.subscription_cancelled',
      category: 'billing',
      type: 'system',
      title: `Subscription Cancelled: ${planName}`,
      body: `Your active ${planName} subscription for ${compName} has been cancelled.`,
      link: '/employer/billing',
      email: emailTemplates.refundOrCancellation({
        companyName: compName,
        title: `Subscription Cancelled: ${planName}`,
        message: `Your ${planName} subscription has been cancelled as requested.`,
      }),
    });

    return clean(updated as Record<string, unknown>);
  },

  async getCreditLedger(companyId: string) {
    const [unlocks, txns] = await Promise.all([
      CandidateViewLogModel.find({ companyId, action: 'resume_download' })
        .sort({ viewedAt: -1 })
        .limit(50)
        .lean(),
      TransactionModel.find({ companyId, status: 'paid' })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);
    return {
      unlocks: unlocks.map((u) => clean(u as Record<string, unknown>)),
      purchases: txns.map((t) => clean(t as Record<string, unknown>)),
    };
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
