import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../core/env';
import { AppError } from '../../core/errors';
import { requireAuth } from '../../core/middleware/auth';
import { getAuthorizedCompanyContext, requireVerifiedCompany } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { auditService } from '../audit/audit.service';
import { billingService } from './billing.service';

export const billingRouter = Router();

billingRouter.get(
  '/transactions',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const requestedCompanyId = req.query.companyId as string | undefined;
    if (req.auth!.role === 'admin' && !requestedCompanyId) {
      res.json(await billingService.listTransactions(undefined));
      return;
    }
    const { companyId } = await getAuthorizedCompanyContext(req, requestedCompanyId);
    res.json(await billingService.listTransactions(companyId));
  })
);

const purchaseSchema = z.object({
  companyId: z.string().optional(),
  planId: z.string().optional(),
  planName: z.string().min(1).max(120),
  basePriceInr: z.number().min(0).max(500000).optional(),
  credits: z.number().int().min(1).max(10000).optional(),
});

billingRouter.post(
  '/purchase',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  requireVerifiedCompany(),
  validateBody(purchaseSchema),
  asyncHandler(async (req, res) => {
    const settings = await auditService.getSettings();
    const isMockMode = String(settings?.paymentMode || 'mock') === 'mock';
    if (req.auth!.role !== 'admin' && (env.NODE_ENV === 'production' || !isMockMode)) {
      throw new AppError(
        'Direct plan purchase is disabled; complete checkout via /payments/create-order and /payments/verify.',
        403,
        'PAYMENT_VERIFICATION_REQUIRED'
      );
    }
    const { companyId } = await getAuthorizedCompanyContext(req, req.body?.companyId);
    const { planId, planName, basePriceInr, credits } = req.body as z.infer<typeof purchaseSchema>;
    const txn = await billingService.purchasePlan(
      companyId,
      planName,
      Number(basePriceInr ?? 0),
      Number(credits ?? 10),
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.role,
      },
      planId
    );
    res.status(201).json(txn);
  })
);

billingRouter.post(
  '/transactions/:id/refund',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
  asyncHandler(async (req, res) => {
    const { action, reason } = req.body || {};
    const updated = await billingService.updateTransactionRefund(
      String(req.params.id),
      action,
      reason,
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      }
    );
    res.json(updated);
  })
);

billingRouter.get(
  '/credit-ledger',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const { companyId } = await getAuthorizedCompanyContext(req, req.query.companyId as string | undefined);
    res.json(await billingService.getCreditLedger(companyId));
  })
);

billingRouter.get(
  '/leads',
  requireAuth,
  requireAdminSubRole('super_admin', 'sales_manager', 'finance'),
  asyncHandler(async (_req, res) => {
    res.json(await billingService.listLeads());
  })
);

billingRouter.post(
  '/leads',
  requireAuth,
  requireAdminSubRole('super_admin', 'sales_manager'),
  asyncHandler(async (req, res) => {
    const saved = await billingService.upsertLead(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

