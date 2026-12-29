import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { optionalAuth, requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { supportService } from './support.service';

export const supportRouter = Router();

const supportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => {
    if (req.auth?.userId) return `user:${req.auth.userId}`;
    const rawIp =
      req.ip ||
      (Array.isArray(req.headers['x-forwarded-for'])
        ? req.headers['x-forwarded-for'][0]
        : req.headers['x-forwarded-for']) ||
      req.socket?.remoteAddress;
    return rawIp ? ipKeyGenerator(rawIp) : 'unknown';
  },
  message: { error: 'Too many support submissions. Please try again later.', code: 'RATE_LIMITED' },
});

const createTicketSchema = z.object({
  category: z.enum(['support', 'grievance', 'fraud_report', 'summons', 'feedback']).default('support'),
  subject: z.string().min(2).max(200),
  description: z.string().min(4).max(5000),
  contactEmail: z.string().email().optional(),
  email: z.string().email().optional(),
  reporterEmail: z.string().email().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  jobId: z.string().max(120).optional(),
  companyId: z.string().max(120).optional(),
});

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
  supportLimiter,
  validateBody(createTicketSchema),
  asyncHandler(async (req, res) => {
    const ticket = await supportService.createTicket({
      ...req.body,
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

