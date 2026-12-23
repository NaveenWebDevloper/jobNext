import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { ApplicationModel } from '../applications/application.model';
import { AuditLogModel } from '../audit/audit.model';
import { TransactionModel } from '../billing/billing.model';
import { CompanyModel } from '../companies/company.model';
import { JobModel } from '../jobs/job.model';
import { SupportTicketModel } from '../support/support.model';
import { UserModel } from '../users/user.model';

export const adminRouter = Router();

adminRouter.get(
  '/dashboard',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const [
      totalUsers,
      blockedUsers,
      activeJobs,
      pendingJobs,
      totalApplications,
      pendingCompanies,
      openTickets,
      transactions,
      jobsBySector,
      jobsByState,
      recentAudits,
    ] = await Promise.all([
      UserModel.countDocuments(),
      UserModel.countDocuments({ blocked: true }),
      JobModel.countDocuments({ status: 'active' }),
      JobModel.countDocuments({ status: 'pending_review' }),
      ApplicationModel.countDocuments(),
      CompanyModel.countDocuments({ verificationStatus: { $ne: 'approved' } }),
      SupportTicketModel.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      TransactionModel.find({ status: 'paid' }).lean(),
      JobModel.aggregate([
        { $group: { _id: '$sector', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      JobModel.aggregate([{ $group: { _id: '$state', count: { $sum: 1 } } }]),
      AuditLogModel.find().sort({ at: -1 }).limit(10).lean(),
    ]);

    const revenueInr = transactions.reduce(
      (sum, t) => sum + Number((t as Record<string, unknown>).totalInr || 0),
      0
    );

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
      recentAudits: recentAudits.map(({ _id, __v, ...rest }) => rest),
    });
  })
);

