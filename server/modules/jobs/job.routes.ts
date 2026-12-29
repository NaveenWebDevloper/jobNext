import { Router } from 'express';
import { AppError } from '../../core/errors';
import { optionalAuth, requireAuth } from '../../core/middleware/auth';
import { assertRecruiterPermission, requireRecruiterPermission, requireVerifiedCompany } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { WalkInEventModel } from './job.model';
import { jobService } from './job.service';
import { recommendationService } from './recommendation.service';

export const jobRouter = Router();

jobRouter.get(
  '/facets',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(await jobService.getFacets());
  })
);

async function handleJobSearch(req: import('express').Request, res: import('express').Response) {
  const q = req.query;
  if (!q.employerUserId && !q.status) {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
  }
  const ids =
    typeof q.ids === 'string' && q.ids.trim()
      ? q.ids.split(',').map((s) => s.trim()).filter(Boolean)
      : undefined;
  const result = await jobService.searchJobs({
    q: (q.q as string | undefined) || (q.keyword as string | undefined),
    district: (q.district as string | undefined) || (q.location as string | undefined),
    state: q.state as string | undefined,
    sector: q.sector as string | undefined,
    experience: q.experience as string | undefined,
    salaryMin: q.salaryMin ? Number(q.salaryMin) : undefined,
    jobType: q.jobType as string | undefined,
    workMode: q.workMode as string | undefined,
    qualification: q.qualification as string | undefined,
    postedWithinDays: q.postedWithinDays ? Number(q.postedWithinDays) : undefined,
    walkInOnly: q.walkInOnly === 'true',
    womenFriendly: q.womenFriendly === 'true',
    wfhOnly: q.wfhOnly === 'true',
    fresherFriendly: q.fresherFriendly === 'true',
    verifiedOnly: q.verifiedOnly === 'true',
    govtOnly: q.govtOnly === 'true',
    overseasOnly: q.overseasOnly === 'true',
    status: q.status as string | undefined,
    employerUserId: q.employerUserId as string | undefined,
    companyId: q.companyId as string | undefined,
    ids,
    lat: q.lat !== undefined ? Number(q.lat) : undefined,
    lng: q.lng !== undefined ? Number(q.lng) : undefined,
    radiusKm: q.radiusKm !== undefined ? Number(q.radiusKm) : undefined,
    sort: (q.sort as 'newest' | 'salary_desc' | 'relevant' | 'nearest') || 'newest',
    page: q.page ? Number(q.page) : 1,
    limit: q.limit ? Number(q.limit) : 12,
  });
  res.json(result);
}

jobRouter.get('/', asyncHandler(handleJobSearch));
jobRouter.get('/search', asyncHandler(handleJobSearch));

jobRouter.get(
  '/recommended',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const q = req.query;
    const result = await recommendationService.getRecommendedJobs({
      userId: req.auth?.userId,
      lat: q.lat !== undefined ? Number(q.lat) : undefined,
      lng: q.lng !== undefined ? Number(q.lng) : undefined,
      radiusKm: q.radiusKm !== undefined ? Number(q.radiusKm) : undefined,
      limit: q.limit ? Number(q.limit) : 8,
    });
    res.json(result);
  })
);

jobRouter.get(
  '/walk-ins',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
    res.json(await jobService.listWalkIns());
  })
);

jobRouter.post(
  '/walk-ins',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canPostJobs'),
  asyncHandler(async (req, res) => {
    const payload = { ...(req.body || {}) } as Record<string, unknown>;
    if (req.auth!.role !== 'admin') {
      const ctx = await assertRecruiterPermission(req, 'canPostJobs');
      payload.companyId = ctx.companyId;
      payload.companyName = String(ctx.company.name || payload.companyName || 'Employer');
      payload.verified = ctx.company.verificationStatus === 'approved';
      if (payload.id) {
        const existingWalkIn = await WalkInEventModel.findOne({ id: String(payload.id) })
          .select('companyId')
          .lean();
        if (
          existingWalkIn &&
          (existingWalkIn as Record<string, unknown>).companyId &&
          String((existingWalkIn as Record<string, unknown>).companyId) !== ctx.companyId
        ) {
          throw new AppError('Not authorized to modify another company walk-in event', 403, 'FORBIDDEN');
        }
      }
    }
    const saved = await jobService.upsertWalkIn(payload, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

jobRouter.delete(
  '/walk-ins/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canPostJobs'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (req.auth!.role !== 'admin') {
      const existing = await WalkInEventModel.findOne({ id }).select('companyId').lean();
      if (!existing) throw new AppError('Walk-in event not found', 404, 'NOT_FOUND');
      const ctx = await assertRecruiterPermission(req, 'canPostJobs');
      if (String((existing as Record<string, unknown>).companyId || '') !== ctx.companyId) {
        throw new AppError('Not authorized to delete another company walk-in event', 403, 'FORBIDDEN');
      }
    }
    res.json(await jobService.deleteWalkIn(id));
  })
);

jobRouter.get(
  '/govt-notifications',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    res.json(await jobService.listGovtNotifications());
  })
);

jobRouter.post(
  '/govt-notifications',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await jobService.upsertGovtNotification(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

jobRouter.delete(
  '/govt-notifications/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    res.json(await jobService.deleteGovtNotification(String(req.params.id)));
  })
);

jobRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(await jobService.getById(String(req.params.id)));
  })
);

jobRouter.post(
  '/',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canPostJobs'),
  asyncHandler(async (req, res) => {
    const payload = { ...(req.body || {}) } as Record<string, unknown>;
    if (req.auth!.role !== 'admin') {
      const ctx = await assertRecruiterPermission(req, 'canPostJobs', payload.companyId as string | undefined);
      payload.companyId = ctx.companyId;
      payload.companyName = String(ctx.company.name || payload.companyName || 'Employer');
    }
    const created = await jobService.createJob(payload, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(created);
  })
);

jobRouter.patch(
  '/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canPostJobs'),
  asyncHandler(async (req, res) => {
    const isAdmin = req.auth!.role === 'admin';
    if (!isAdmin) {
      const existing = await jobService.getOwnerInfo(String(req.params.id));
      const ctx = await assertRecruiterPermission(req, 'canPostJobs');
      if (String(existing.companyId) !== ctx.companyId) {
        throw new AppError('Not authorized to modify another company job', 403, 'FORBIDDEN');
      }
    }
    const updated = await jobService.updateJob(
      String(req.params.id),
      req.body || {},
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      },
      { isAdmin }
    );
    res.json(updated);
  })
);

jobRouter.delete(
  '/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canPostJobs'),
  asyncHandler(async (req, res) => {
    if (req.auth!.role !== 'admin') {
      const existing = await jobService.getOwnerInfo(String(req.params.id));
      const ctx = await assertRecruiterPermission(req, 'canPostJobs');
      if (String(existing.companyId) !== ctx.companyId) {
        throw new AppError('Not authorized to delete another company job', 403, 'FORBIDDEN');
      }
    }
    const result = await jobService.deleteJob(String(req.params.id), {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(result);
  })
);

