import { Router } from 'express';
import { AppError } from '../../core/errors';
import { requireAuth } from '../../core/middleware/auth';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { EmailLogModel } from '../notifications/emailLog.model';
import { notificationService } from '../notifications/notification.service';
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
    res.json(
      await messagingService.listNotifications(req.auth!.userId, {
        since: req.query.since as string | undefined,
        unreadOnly: req.query.unreadOnly === 'true',
        type: req.query.type as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      })
    );
  })
);

messagingRouter.post(
  '/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.markRead(String(req.params.id), req.auth!.userId));
  })
);

messagingRouter.post(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.markAllRead(req.auth!.userId));
  })
);

messagingRouter.delete(
  '/notifications/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await messagingService.deleteNotification(String(req.params.id), req.auth!.userId));
  })
);

messagingRouter.post(
  '/notifications/digest',
  asyncHandler(async (req, res) => {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = req.headers.authorization;
    const isCronValid = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
    if (!isCronValid) {
      throw new AppError('Unauthorized digest trigger', 401, 'UNAUTHORIZED');
    }
    res.json(await notificationService.runScheduledDigests());
  })
);

messagingRouter.post(
  '/notifications/digest/run',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    res.json(await notificationService.runScheduledDigests());
  })
);

messagingRouter.get(
  '/notifications/email-logs',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const logs = await EmailLogModel.find().sort({ createdAt: -1 }).limit(limit).lean();
    res.json(logs.map(({ _id, __v, ...rest }) => rest));
  })
);

