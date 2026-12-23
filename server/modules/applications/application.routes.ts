import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { applicationService } from './application.service';

export const applicationRouter = Router();

applicationRouter.post(
  '/apply',
  requireAuth,
  requireRole('jobseeker'),
  asyncHandler(async (req, res) => {
    const { jobId, coverNote, screeningAnswers } = req.body || {};
    const app = await applicationService.apply(req.auth!.userId, jobId, coverNote, screeningAnswers);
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
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    res.json(
      await applicationService.listByEmployer(
        req.query.companyId as string | undefined,
        req.query.jobId as string | undefined
      )
    );
  })
);

applicationRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('employer', 'agency', 'admin', 'jobseeker'),
  asyncHandler(async (req, res) => {
    const { status, employerNotes, interviewSchedule } = req.body || {};
    const updated = await applicationService.updateStatus(String(req.params.id), status, {
      employerNotes,
      interviewSchedule,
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

