import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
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

