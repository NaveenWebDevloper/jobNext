import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { prepareService } from './prepare.service';

export const prepareRouter = Router();

prepareRouter.get(
  '/quizzes',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    res.json(await prepareService.listQuizzes());
  })
);

prepareRouter.post(
  '/quizzes',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await prepareService.upsertQuiz(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

prepareRouter.delete(
  '/quizzes/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    res.json(await prepareService.deleteQuiz(String(req.params.id)));
  })
);

prepareRouter.get(
  '/contests',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(await prepareService.listContests());
  })
);

prepareRouter.post(
  '/contests',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await prepareService.upsertContest(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

prepareRouter.post(
  '/contests/:id/register',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await prepareService.registerContest(String(req.params.id), req.auth!.userId));
  })
);

