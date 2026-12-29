import { Router } from 'express';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { fileStorage } from '../../core/storage';
import { ApplicationModel } from '../applications/application.model';
import { AuditLogModel } from '../audit/audit.model';
import {
  EmployerSubscriptionModel,
  SubscriptionPlanModel,
  TransactionModel,
} from '../billing/billing.model';
import { billingService } from '../billing/billing.service';
import { CompanyModel } from '../companies/company.model';
import { JobModel } from '../jobs/job.model';
import { appUrl } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { SupportTicketModel } from '../support/support.model';
import { CandidateDocumentModel } from '../users/candidateDocument.model';
import { UserModel } from '../users/user.model';

export const adminRouter = Router();

adminRouter.get(
  '/dashboard',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString();

    const [
      totalUsers,
      blockedUsers,
      activeJobs,
      pendingJobs,
      totalApplications,
      pendingCompanies,
      openTickets,
      revenueAgg,
      jobsBySector,
      jobsByState,
      recentAudits,
      signupAgg,
    ] = await Promise.all([
      UserModel.countDocuments(),
      UserModel.countDocuments({ blocked: true }),
      JobModel.countDocuments({ status: 'active' }),
      JobModel.countDocuments({ status: 'pending_review' }),
      ApplicationModel.countDocuments(),
      CompanyModel.countDocuments({ verificationStatus: { $ne: 'approved' } }),
      SupportTicketModel.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      TransactionModel.aggregate([
        { $match: { status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$totalInr' } } },
      ]),
      JobModel.aggregate([
        { $group: { _id: '$sector', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      JobModel.aggregate([{ $group: { _id: '$state', count: { $sum: 1 } } }]),
      AuditLogModel.find().sort({ at: -1 }).limit(10).lean(),
      UserModel.aggregate([
        { $match: { createdAt: { $type: 'string', $gte: sixMonthsStart } } },
        { $group: { _id: { $substrCP: ['$createdAt', 0, 7] }, signups: { $sum: 1 } } },
      ]),
    ]);

    const revenueInr = Number((revenueAgg[0] as { total?: number } | undefined)?.total || 0);

    // Real 6-month signup series
    const monthBuckets = new Map<string, { key: string; month: string; signups: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      monthBuckets.set(key, { key, month: label, signups: 0 });
    }
    for (const row of signupAgg as { _id: string; signups: number }[]) {
      const bucket = monthBuckets.get(String(row._id));
      if (bucket) bucket.signups = Number(row.signups || 0);
    }

    res.json({
      kpis: {
        totalUsers,
        blockedUsers,
        activeJobs,
        pendingJobs,
        totalApplications,
        pendingCompanies,
        openTickets,
        revenueInr,
      },
      jobsBySector: jobsBySector.map((s) => ({ sector: s._id, count: s.count })),
      jobsByState: jobsByState.map((s) => ({ state: s._id, count: s.count })),
      signupSeries: Array.from(monthBuckets.values()).map(({ month, signups }) => ({ month, signups })),
      recentAudits: recentAudits.map(({ _id, __v, ...rest }) => rest),
    });
  })
);

adminRouter.get(
  '/reports',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance', 'sales_manager'),
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(1, Number(req.query.days || 30)));
    const cutoff = new Date(Date.now() - days * 86400000).toISOString();

    const [txnAgg, jobsByDistAgg, seekersByDistAgg, appsAgg, ticketsAgg] = await Promise.all([
      TransactionModel.aggregate([
        { $match: { createdAt: { $gte: cutoff } } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalInr: { $sum: { $ifNull: ['$totalInr', 0] } },
            gstInr: {
              $sum: {
                $add: [
                  { $ifNull: ['$cgst', 0] },
                  { $ifNull: ['$sgst', 0] },
                  { $ifNull: ['$igst', 0] },
                ],
              },
            },
          },
        },
      ]),
      JobModel.aggregate([
        { $group: { _id: { $ifNull: ['$district', 'Other'] }, count: { $sum: 1 } } },
      ]),
      UserModel.aggregate([
        { $match: { role: 'jobseeker' } },
        { $group: { _id: { $ifNull: ['$profile.currentDistrict', 'Other'] }, count: { $sum: 1 } } },
      ]),
      ApplicationModel.aggregate([
        { $match: { appliedAt: { $gte: cutoff } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      SupportTicketModel.aggregate([
        {
          $facet: {
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          },
        },
      ]),
    ]);

    const txnByStatus = new Map(
      (txnAgg as { _id: string; count: number; totalInr: number; gstInr: number }[]).map((r) => [
        String(r._id),
        r,
      ])
    );
    const paidRow = txnByStatus.get('paid');
    const refundedRow = txnByStatus.get('refunded');
    const creditNoteRow = txnByStatus.get('credit_note');
    const creditIssuedRow = txnByStatus.get('credit_note_issued');

    const revenueSummary = {
      paidCount: Number(paidRow?.count || 0),
      paidTotalInr: Number(paidRow?.totalInr || 0),
      gstCollectedInr: Number(paidRow?.gstInr || 0),
      refundedCount:
        Number(refundedRow?.count || 0) +
        Number(creditNoteRow?.count || 0) +
        Number(creditIssuedRow?.count || 0),
      refundedTotalInr:
        Number(refundedRow?.totalInr || 0) +
        Number(creditNoteRow?.totalInr || 0) +
        Number(creditIssuedRow?.totalInr || 0),
    };

    const districtMap = new Map<string, { district: string; jobs: number; seekers: number }>();
    for (const row of jobsByDistAgg as { _id: string; count: number }[]) {
      const dist = String(row._id || 'Other');
      const cur = districtMap.get(dist) || { district: dist, jobs: 0, seekers: 0 };
      cur.jobs += Number(row.count || 0);
      districtMap.set(dist, cur);
    }
    for (const row of seekersByDistAgg as { _id: string; count: number }[]) {
      const dist = String(row._id || 'Other');
      const cur = districtMap.get(dist) || { district: dist, jobs: 0, seekers: 0 };
      cur.seekers += Number(row.count || 0);
      districtMap.set(dist, cur);
    }

    const appCounts = new Map(
      (appsAgg as { _id: string; count: number }[]).map((r) => [String(r._id), Number(r.count || 0)])
    );
    const appliedTotal = Array.from(appCounts.values()).reduce((s, n) => s + n, 0);
    const selectedCount = appCounts.get('selected') || 0;
    const interviewCount = appCounts.get('interview') || 0;
    const shortlistedCount = appCounts.get('shortlisted') || 0;

    const applicationFunnel = {
      applied: appliedTotal,
      shortlisted: shortlistedCount + interviewCount + selectedCount,
      interview: interviewCount + selectedCount,
      selected: selectedCount,
      rejected: appCounts.get('rejected') || 0,
    };

    const ticketFacet = (ticketsAgg[0] || {}) as {
      byStatus?: { _id: string; count: number }[];
      byCategory?: { _id: string; count: number }[];
    };
    const tStatus = new Map((ticketFacet.byStatus || []).map((r) => [String(r._id), Number(r.count || 0)]));
    const tCat = new Map((ticketFacet.byCategory || []).map((r) => [String(r._id), Number(r.count || 0)]));
    const totalTickets = Array.from(tStatus.values()).reduce((s, n) => s + n, 0);

    const supportSummary = {
      total: totalTickets,
      open: tStatus.get('open') || 0,
      inProgress: tStatus.get('in_progress') || 0,
      resolved: (tStatus.get('resolved') || 0) + (tStatus.get('closed') || 0),
      fraudReports: tCat.get('fraud_report') || 0,
      grievances: tCat.get('grievance') || 0,
    };

    res.json({
      days,
      revenueSummary,
      districtBreakdown: Array.from(districtMap.values()).sort((a, b) => b.jobs - a.jobs).slice(0, 15),
      applicationFunnel,
      supportSummary,
    });
  })
);

adminRouter.get(
  '/resumes',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator', 'support_agent'),
  asyncHandler(async (req, res) => {
    const query: Record<string, unknown> = {};
    if (req.query.category && req.query.category !== 'all') {
      query.category = String(req.query.category);
    }
    if (req.query.verificationStatus && req.query.verificationStatus !== 'all') {
      query.verificationStatus = String(req.query.verificationStatus);
    }
    if (req.query.userId) {
      query.userId = String(req.query.userId);
    }
    if (req.query.q) {
      const escapedQ = String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.name = { $regex: escapedQ, $options: 'i' };
    }

    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));

    const [docs, total] = await Promise.all([
      CandidateDocumentModel.find(query)
        .select('-dataBase64')
        .sort({ uploadedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      CandidateDocumentModel.countDocuments(query),
    ]);

    const userIds = Array.from(new Set(docs.map((d) => String((d as Record<string, unknown>).userId))));
    const users = await UserModel.find({ id: { $in: userIds } }).select('id name email role').lean();
    const userMap = new Map(users.map((u) => [String((u as Record<string, unknown>).id), u as Record<string, unknown>]));

    res.json({
      items: docs.map((doc) => {
        const { _id, __v, ...rest } = doc as Record<string, unknown>;
        const owner = userMap.get(String(rest.userId));
        return {
          ...rest,
          ownerName: owner?.name ? String(owner.name) : 'Unknown',
          ownerEmail: owner?.email ? String(owner.email) : '',
          ownerRole: owner?.role ? String(owner.role) : '',
        };
      }),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

adminRouter.patch(
  '/resumes/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator', 'support_agent'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const verificationStatus = String(req.body?.verificationStatus || 'verified');
    const updated = await CandidateDocumentModel.findOneAndUpdate(
      { id },
      { $set: { verificationStatus } },
      { new: true }
    )
      .select('-dataBase64')
      .lean();
    if (!updated) throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');

    eventBus.emitAudit({
      actorId: req.auth!.userId,
      actorEmail: req.auth!.email,
      actorRole: req.auth!.adminSubRole || req.auth!.role,
      action: 'VERIFY_DOCUMENT',
      targetType: 'resume',
      targetId: id,
      target: String((updated as Record<string, unknown>).name || id),
      afterSummary: verificationStatus,
    });

    const updatedObj = updated as Record<string, unknown>;
    await notificationService.notifyUsers({
      userIds: [String(updatedObj.userId)],
      eventKey: 'document.verified',
      category: 'system',
      type: 'system',
      soundCue: verificationStatus === 'verified' ? 'success' : 'alert',
      title: `Document ${verificationStatus}: ${updatedObj.name}`,
      body: `Your document "${updatedObj.name}" verification status is now "${verificationStatus}".`,
      link: '/dashboard/profile',
      email: {
        subject: `Document Verification Update: ${updatedObj.name}`,
        heading: `Document Status: ${verificationStatus}`,
        bodyHtml: `<p>Your uploaded document <strong>${String(updatedObj.name)}</strong> has been marked as <strong>${verificationStatus}</strong> by our verification team.</p>`,
        ctaLabel: 'Open Document Vault',
        ctaUrl: appUrl('/dashboard/profile'),
      },
    });

    const { _id, __v, ...rest } = updatedObj;
    res.json(rest);
  })
);

adminRouter.delete(
  '/resumes/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const doc = await CandidateDocumentModel.findOneAndDelete({ id }).lean();
    if (!doc) throw new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND');

    const d = doc as Record<string, unknown>;
    await fileStorage.deleteFile({
      storageProvider: d.storageProvider as string | undefined,
      storageKey: d.storageKey as string | undefined,
    });
    await UserModel.updateOne({ id: String(d.userId) }, { $pull: { resumes: { id } } });

    eventBus.emitAudit({
      actorId: req.auth!.userId,
      actorEmail: req.auth!.email,
      actorRole: req.auth!.adminSubRole || req.auth!.role,
      action: 'DELETE_DOCUMENT',
      targetType: 'resume',
      targetId: id,
      target: String(d.name || id),
    });

    await notificationService.notifyUsers({
      userIds: [String(d.userId)],
      eventKey: 'document.deleted',
      category: 'system',
      type: 'system',
      soundCue: 'alert',
      title: `Document Removed: ${d.name}`,
      body: `Your document "${d.name}" was removed during moderation review.`,
      link: '/dashboard/profile',
      email: {
        subject: `Document Removed from Vault: ${d.name}`,
        heading: 'Document Removed by Moderator',
        bodyHtml: `<p>Your document <strong>${String(d.name)}</strong> was removed during compliance moderation.</p>`,
        ctaLabel: 'Open Document Vault',
        ctaUrl: appUrl('/dashboard/profile'),
      },
    });

    res.json({ ok: true });
  })
);

adminRouter.get(
  '/subscriptions',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance', 'sales_manager'),
  asyncHandler(async (req, res) => {
    const query: Record<string, unknown> = {};
    if (req.query.status && req.query.status !== 'all') {
      query.status = String(req.query.status);
    }
    const subs = await EmployerSubscriptionModel.find(query).sort({ createdAt: -1 }).limit(100).lean();
    const companyIds = Array.from(new Set(subs.map((s) => String((s as Record<string, unknown>).companyId))));
    const companies = await CompanyModel.find({ id: { $in: companyIds } }).select('id name district').lean();
    const compMap = new Map(companies.map((c) => [String((c as Record<string, unknown>).id), c as Record<string, unknown>]));

    res.json(
      subs.map((s) => {
        const { _id, __v, ...rest } = s as Record<string, unknown>;
        const comp = compMap.get(String(rest.companyId));
        return {
          ...rest,
          companyName: comp?.name ? String(comp.name) : String(rest.companyId),
        };
      })
    );
  })
);

adminRouter.post(
  '/subscriptions/grant',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
  asyncHandler(async (req, res) => {
    const { companyId, planId } = req.body || {};
    if (!companyId || !planId) {
      throw new AppError('companyId and planId are required', 400, 'VALIDATION_ERROR');
    }
    const plan = await SubscriptionPlanModel.findOne({ id: String(planId) }).lean();
    if (!plan) throw new AppError('Subscription plan not found', 404, 'PLAN_NOT_FOUND');

    const sub = await billingService.activateSubscription(
      String(companyId),
      plan as Record<string, unknown>,
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      }
    );

    const companyRecipientIds = await notificationService.getCompanyRecipientIds(String(companyId));
    const planName = String((plan as Record<string, unknown>).name || 'Employer Plan');
    await notificationService.notifyUsers({
      userIds: companyRecipientIds,
      eventKey: 'billing.subscription_granted',
      category: 'billing',
      type: 'system',
      priority: 'high',
      soundCue: 'success',
      title: `Plan Granted: ${planName}`,
      body: `JobzNext Admin activated ${planName} on your employer account.`,
      link: '/employer/billing',
      email: {
        subject: `Subscription Activated: ${planName} — JobzNext`,
        heading: `Your ${planName} Is Now Active`,
        bodyHtml: `<p>An administrator has activated <strong>${planName}</strong> on your company account.</p>`,
        ctaLabel: 'View Plans & Credits',
        ctaUrl: appUrl('/employer/billing'),
      },
    });

    res.status(201).json(sub);
  })
);

adminRouter.post(
  '/subscriptions/:id/cancel',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
  asyncHandler(async (req, res) => {
    const sub = await EmployerSubscriptionModel.findOneAndUpdate(
      { id: String(req.params.id) },
      { $set: { status: 'cancelled' } },
      { new: true }
    ).lean();
    if (!sub) throw new AppError('Subscription not found', 404, 'SUBSCRIPTION_NOT_FOUND');
    const { _id, __v, ...rest } = sub as Record<string, unknown>;
    const companyRecipientIds = await notificationService.getCompanyRecipientIds(
      String(rest.companyId || '')
    );
    if (companyRecipientIds.length > 0) {
      await notificationService.notifyUsers({
        userIds: companyRecipientIds,
        eventKey: 'billing.subscription_cancelled',
        category: 'billing',
        type: 'system',
        title: `Subscription Cancelled: ${rest.planName}`,
        body: `Your ${rest.planName} subscription was cancelled by an administrator.`,
        link: '/employer/billing',
        email: {
          subject: `Subscription Cancelled: ${rest.planName}`,
          heading: 'Subscription Cancelled',
          bodyHtml: `<p>Your <strong>${String(rest.planName || 'Employer')}</strong> subscription has been cancelled.</p>`,
          ctaLabel: 'View Billing',
          ctaUrl: appUrl('/employer/billing'),
        },
      });
    }
    res.json(rest);
  })
);

