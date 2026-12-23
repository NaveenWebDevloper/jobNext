import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { supportService } from './support.service';

export const supportRouter = Router();

supportRouter.get(
  '/tickets',
  requireAuth,
  requireAdminSubRole('super_admin', 'support_agent', 'moderator'),
  asyncHandler(async (req, res) => {
    res.json(
      await supportService.listTickets({
        category: req.query.category as string | undefined,
        status: req.query.status as string | undefined,
        priority: req.query.priority as string | undefined,
      })
    );
  })
);

supportRouter.post(
  '/tickets',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const ticket = await supportService.createTicket({
      ...(req.body || {}),
      userId: req.auth?.userId,
    });
    res.status(201).json(ticket);
  })
);

supportRouter.patch(
  '/tickets/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'support_agent', 'moderator'),
  asyncHandler(async (req, res) => {
    const updated = await supportService.updateTicket(String(req.params.id), req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

supportRouter.post(
  '/tickets/:id/replies',
  requireAuth,
  requireAdminSubRole('super_admin', 'support_agent', 'moderator'),
  asyncHandler(async (req, res) => {
    const updated = await supportService.addReply(
      String(req.params.id),
      String(req.body?.body || ''),
      Boolean(req.body?.isInternal),
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      }
    );
    res.json(updated);
  })
);

supportRouter.get(
  '/blacklist',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator'),
  asyncHandler(async (_req, res) => {
    res.json(await supportService.listBlacklist());
  })
);

supportRouter.post(
  '/blacklist',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator'),
  asyncHandler(async (req, res) => {
    const created = await supportService.addBlacklist(req.body, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(created);
  })
);

supportRouter.delete(
  '/blacklist/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator'),
  asyncHandler(async (req, res) => {
    res.json(
      await supportService.removeBlacklist(String(req.params.id), {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      })
    );
  })
);

