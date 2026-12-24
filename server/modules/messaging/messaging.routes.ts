import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { messagingService } from './messaging.service';

export const messagingRouter = Router();

messagingRouter.get(
  '/threads',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.listThreads(req.auth!.userId));
  })
);

messagingRouter.post(
  '/threads',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const thread = await messagingService.findOrCreateThread(
      { id: req.auth!.userId, email: req.auth!.email, role: req.auth!.role },
      {
        seekerId: String(req.body?.seekerId || ''),
        jobId: req.body?.jobId ? String(req.body.jobId) : undefined,
        jobTitle: req.body?.jobTitle ? String(req.body.jobTitle) : undefined,
      }
    );
    res.status(201).json(thread);
  })
);

messagingRouter.post(
  '/threads/:id/messages',
  requireAuth,
  asyncHandler(async (req, res) => {
    const updated = await messagingService.sendMessage(
      String(req.params.id),
      req.auth!.userId,
      req.body?.senderName || req.auth!.email,
      req.body?.body || ''
    );
    res.json(updated);
  })
);

messagingRouter.get(
  '/notifications',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.listNotifications(req.auth!.userId));
  })
);

messagingRouter.post(
  '/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.markRead(String(req.params.id)));
  })
);

messagingRouter.post(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.markAllRead(req.auth!.userId));
  })
);

