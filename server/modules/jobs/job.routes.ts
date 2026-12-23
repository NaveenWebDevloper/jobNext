import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { jobService } from './job.service';

export const jobRouter = Router();

jobRouter.get(
  '/facets',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(await jobService.getFacets());
  })
);

jobRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = req.query;
    if (!q.employerUserId && !q.status) {
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
    }
    const ids =
      typeof q.ids === 'string' && q.ids.trim()
        ? q.ids.split(',').map((s) => s.trim()).filter(Boolean)
        : undefined;
    const result = await jobService.searchJobs({
      q: q.q as string | undefined,
      district: q.district as string | undefined,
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
      sort: (q.sort as 'newest' | 'salary_desc' | 'relevant') || 'newest',
      page: q.page ? Number(q.page) : 1,
      limit: q.limit ? Number(q.limit) : 12,
    });
    res.json(result);
  })
);

jobRouter.get(
  '/walk-ins',
  asyncHandler(async (_req, res) => {
    res.json(await jobService.listWalkIns());
  })
);

jobRouter.post(
  '/walk-ins',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await jobService.upsertWalkIn(req.body || {}, {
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
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    res.json(await jobService.deleteWalkIn(String(req.params.id)));
  })
);

jobRouter.get(
  '/govt-notifications',
  asyncHandler(async (_req, res) => {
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
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const created = await jobService.createJob(req.body || {}, {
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
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const updated = await jobService.updateJob(String(req.params.id), req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

jobRouter.delete(
  '/:id',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const result = await jobService.deleteJob(String(req.params.id), {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(result);
  })
);

