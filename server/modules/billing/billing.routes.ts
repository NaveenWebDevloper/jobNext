import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { getAuthorizedCompanyContext, requireVerifiedCompany } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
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

billingRouter.post(
  '/purchase',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  requireVerifiedCompany(),
  asyncHandler(async (req, res) => {
    const { companyId } = await getAuthorizedCompanyContext(req, req.body?.companyId);
    const { planName, basePriceInr, credits } = req.body || {};
    const txn = await billingService.purchasePlan(
      companyId,
      planName,
      Number(basePriceInr),
      Number(credits || 10),
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.role,
      }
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

