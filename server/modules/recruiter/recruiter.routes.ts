import { Router, type Request } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import {
  getAuthorizedCompanyContext,
  requireRecruiterPermission,
  requireVerifiedCompany,
} from '../../core/middleware/companyAccess';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { UserModel } from '../users/user.model';
import { recruiterService } from './recruiter.service';

export const recruiterRouter = Router();

recruiterRouter.use(requireAuth, requireVerifiedCompany());

async function getRecruiterCompanyId(req: Request): Promise<string | undefined> {
  if (req.auth!.role !== 'admin') {
    const ctx = await getAuthorizedCompanyContext(req);
    return ctx.companyId;
  }
  const requested = typeof req.query.companyId === 'string' ? req.query.companyId : undefined;
  if (requested) return requested;
  const admin = await UserModel.findOne({ id: req.auth!.userId }).select('companyId').lean();
  return (admin as Record<string, unknown> | null)?.companyId
    ? String((admin as Record<string, unknown>).companyId)
    : undefined;
}

recruiterRouter.get(
  '/dashboard-stats',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    res.json(await recruiterService.getDashboardStats(companyId));
  })
);

recruiterRouter.get(
  '/analytics',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    const days = req.query.days ? Number(req.query.days) : 7;
    res.json(await recruiterService.getAnalytics(companyId, days));
  })
);

recruiterRouter.post(
  '/candidates/search',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireRecruiterPermission('canSearchCandidates'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    res.json(await recruiterService.searchCandidates(req.body || {}, companyId, req.auth!.userId));
  })
);

recruiterRouter.get(
  '/candidates/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireRecruiterPermission('canSearchCandidates'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    const jobId = typeof req.query.jobId === 'string' && req.query.jobId ? req.query.jobId : undefined;
    res.json(
      await recruiterService.getCandidateFullProfile(
        String(req.params.id),
        req.auth!.userId,
        companyId,
        jobId
      )
    );
  })
);

recruiterRouter.post(
  '/candidates/:id/invite',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireRecruiterPermission('canSearchCandidates'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    if (!companyId) {
      res.status(400).json({ error: 'Company context required' });
      return;
    }
    res.json(
      await recruiterService.inviteCandidateToJob(
        String(req.params.id),
        String(req.body?.jobId || ''),
        companyId,
        req.auth!.userId
      )
    );
  })
);

recruiterRouter.post(
  '/candidates/bulk-shortlist',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireRecruiterPermission('canSearchCandidates'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    if (!companyId) {
      res.status(400).json({ error: 'Company context required', code: 'NO_COMPANY' });
      return;
    }
    const { jobId, candidateIds } = req.body || {};
    res.json(
      await recruiterService.bulkShortlist(
        String(jobId),
        Array.isArray(candidateIds) ? candidateIds : [],
        companyId,
        req.auth!.userId
      )
    );
  })
);

recruiterRouter.get(
  '/jobs/:jobId/recommendations',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  requireRecruiterPermission('canSearchCandidates'),
  asyncHandler(async (req, res) => {
    const companyId = await getRecruiterCompanyId(req);
    res.json(await recruiterService.getJobRecommendations(String(req.params.jobId), companyId, req.auth!.userId));
  })
);

recruiterRouter.get(
  '/folders',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(await recruiterService.listFolders(companyId));
  })
);

recruiterRouter.post(
  '/folders',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.status(201).json(await recruiterService.createFolder(companyId, req.auth!.userId, String(req.body?.name || 'Shortlist')));
  })
);

recruiterRouter.post(
  '/folders/:id/candidates',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(
      await recruiterService.toggleCandidateInFolder(
        String(req.params.id),
        companyId,
        String(req.body?.candidateId)
      )
    );
  })
);

recruiterRouter.delete(
  '/folders/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(await recruiterService.deleteFolder(String(req.params.id), companyId));
  })
);

recruiterRouter.put(
  '/notes/:candidateId',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(
      await recruiterService.saveNote(
        companyId,
        req.auth!.userId,
        String(req.params.candidateId),
        String(req.body?.note || '')
      )
    );
  })
);

recruiterRouter.get(
  '/saved-searches',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(await recruiterService.listSavedSearches(companyId));
  })
);

recruiterRouter.post(
  '/saved-searches',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.status(201).json(
      await recruiterService.createSavedSearch(
        companyId,
        req.auth!.userId,
        String(req.body?.name || 'Saved Search'),
        req.body?.filters || {}
      )
    );
  })
);

recruiterRouter.delete(
  '/saved-searches/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(await recruiterService.deleteSavedSearch(String(req.params.id), companyId));
  })
);

recruiterRouter.get(
  '/recent-views',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const companyId = (await getRecruiterCompanyId(req)) || req.auth!.userId;
    res.json(await recruiterService.listRecentViews(companyId));
  })
);

