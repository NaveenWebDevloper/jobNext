import { Router } from 'express';
import { AppError } from '../../core/errors';
import { requireAuth } from '../../core/middleware/auth';
import { assertVerifiedCompany, getAuthorizedCompanyContext } from '../../core/middleware/companyAccess';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { ApplicationModel } from './application.model';
import { applicationService } from './application.service';

export const applicationRouter = Router();

applicationRouter.post(
  '/apply',
  requireAuth,
  requireRole('jobseeker'),
  asyncHandler(async (req, res) => {
    const { jobId, coverNote, screeningAnswers, resumeId, resumeName } = req.body || {};
    const app = await applicationService.apply(req.auth!.userId, jobId, coverNote, screeningAnswers, {
      resumeId,
      resumeName,
    });
    res.status(201).json(app);
  })
);

applicationRouter.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await applicationService.listBySeeker(req.auth!.userId));
  })
);

applicationRouter.get(
  '/employer/pipeline',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    let companyId = req.query.companyId as string | undefined;
    if (req.auth!.role !== 'admin') {
      await assertVerifiedCompany(req, companyId);
      const ctx = await getAuthorizedCompanyContext(req, companyId);
      companyId = ctx.companyId;
    }
    if (!companyId) {
      throw new AppError('Company ID is required', 400, 'COMPANY_REQUIRED');
    }
    res.json(
      await applicationService.getEmployerPipeline(
        companyId,
        req.query.jobId as string | undefined
      )
    );
  })
);

applicationRouter.get(
  '/employer',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    let companyId = req.query.companyId as string | undefined;
    if (req.auth!.role !== 'admin') {
      await assertVerifiedCompany(req, companyId);
      const ctx = await getAuthorizedCompanyContext(req, companyId);
      companyId = ctx.companyId;
    }
    res.json(
      await applicationService.listByEmployer(
        companyId,
        req.query.jobId as string | undefined
      )
    );
  })
);

applicationRouter.patch(
  '/bulk-status',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    let companyId: string | undefined;
    if (req.auth!.role !== 'admin') {
      await assertVerifiedCompany(req);
      const ctx = await getAuthorizedCompanyContext(req);
      companyId = ctx.companyId;
    }
    const { applicationIds, status, employerNotes } = req.body || {};
    const result = await applicationService.bulkUpdateStatus(
      Array.isArray(applicationIds) ? applicationIds.map(String) : [],
      String(status || 'shortlisted'),
      {
        companyId,
        employerNotes,
        actorId: req.auth!.userId,
        actorName: req.auth!.email,
      }
    );
    res.json(result);
  })
);

applicationRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin', 'jobseeker'),
  asyncHandler(async (req, res) => {
    const app = await ApplicationModel.findOne({ id: String(req.params.id) }).lean();
    if (!app) throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
    const appObj = app as Record<string, unknown>;

    const { status, employerNotes, interviewSchedule, recruiterRating } = req.body || {};

    if (req.auth!.role === 'jobseeker') {
      if (String(appObj.seekerId) !== req.auth!.userId) {
        throw new AppError('Not authorized to modify another seeker application', 403, 'FORBIDDEN');
      }
      if (status !== 'withdrawn') {
        throw new AppError('Job seekers may only withdraw their own application', 403, 'FORBIDDEN');
      }
    } else if (req.auth!.role !== 'admin') {
      await assertVerifiedCompany(req, String(appObj.companyId));
      await getAuthorizedCompanyContext(req, String(appObj.companyId));
    }

    const parsedRating =
      req.auth!.role !== 'jobseeker' &&
      typeof recruiterRating === 'number' &&
      recruiterRating >= 1 &&
      recruiterRating <= 5
        ? Math.round(recruiterRating)
        : undefined;
    const updated = await applicationService.updateStatus(String(req.params.id), status, {
      employerNotes: req.auth!.role === 'jobseeker' ? undefined : employerNotes,
      interviewSchedule: req.auth!.role === 'jobseeker' ? undefined : interviewSchedule,
      recruiterRating: parsedRating,
      actorId: req.auth!.userId,
      actorName: req.auth!.email,
    });
    res.json(updated);
  })
);

applicationRouter.post(
  '/saved/:jobId/toggle',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await applicationService.toggleSavedJob(req.auth!.userId, String(req.params.jobId)));
  })
);

applicationRouter.get(
  '/alerts',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await applicationService.listAlerts(req.auth!.userId));
  })
);

applicationRouter.post(
  '/alerts',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.status(201).json(await applicationService.createAlert(req.auth!.userId, req.body || {}));
  })
);

applicationRouter.patch(
  '/alerts/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(
      await applicationService.toggleAlert(
        String(req.params.id),
        req.auth!.userId,
        Boolean(req.body?.active)
      )
    );
  })
);

applicationRouter.delete(
  '/alerts/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await applicationService.deleteAlert(String(req.params.id), req.auth!.userId));
  })
);

