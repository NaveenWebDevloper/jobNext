import { Router } from 'express';
import { AppError } from '../../core/errors';
import { requireAuth } from '../../core/middleware/auth';
import { getAuthorizedCompanyContext } from '../../core/middleware/companyAccess';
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
  '/employer',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    let companyId = req.query.companyId as string | undefined;
    if (req.auth!.role !== 'admin') {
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
  '/:id/status',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin', 'jobseeker'),
  asyncHandler(async (req, res) => {
    if (req.auth!.role !== 'admin' && req.auth!.role !== 'jobseeker') {
      const app = await ApplicationModel.findOne({ id: String(req.params.id) }).lean();
      if (!app) throw new AppError('Application not found', 404, 'APPLICATION_NOT_FOUND');
      await getAuthorizedCompanyContext(req, String((app as Record<string, unknown>).companyId));
    }
    const { status, employerNotes, interviewSchedule } = req.body || {};
    const updated = await applicationService.updateStatus(String(req.params.id), status, {
      employerNotes,
      interviewSchedule,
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
    res.json(await applicationService.toggleAlert(String(req.params.id), Boolean(req.body?.active)));
  })
);

applicationRouter.delete(
  '/alerts/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await applicationService.deleteAlert(String(req.params.id)));
  })
);

