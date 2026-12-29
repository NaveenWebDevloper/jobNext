import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../core/middleware/auth';
import { assertVerifiedCompany, getAuthorizedCompanyContext } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { billingService } from './billing.service';

export const subscriptionRouter = Router();

subscriptionRouter.get(
  '/plans',
  asyncHandler(async (req, res) => {
    if (req.query.all !== 'true') {
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=300');
    }
    res.json(await billingService.listPlans(req.query.all === 'true'));
  })
);

const planSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(1).max(60).optional(),
  name: z.string().min(2).max(120),
  nameTe: z.string().max(120).optional(),
  tagline: z.string().max(240).optional(),
  priceInr: z.number().min(0).max(500000),
  validityDays: z.number().int().min(1).max(3650).optional(),
  jobLimit: z.number().int().min(0).max(10000).optional(),
  resumeUnlockCredits: z.number().int().min(0).max(100000).optional(),
  featuredJobsLimit: z.number().int().min(0).max(1000).optional(),
  recruiterSeats: z.number().int().min(1).max(500).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  features: z.array(z.string()).max(30).optional(),
});

subscriptionRouter.post(
  '/plans',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
  validateBody(planSchema),
  asyncHandler(async (req, res) => {
    const saved = await billingService.upsertPlan(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

subscriptionRouter.patch(
  '/plans/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
  validateBody(planSchema.partial()),
  asyncHandler(async (req, res) => {
    const saved = await billingService.upsertPlan(
      { ...(req.body || {}), id: String(req.params.id) },
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      }
    );
    res.json(saved);
  })
);

subscriptionRouter.delete(
  '/plans/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
  asyncHandler(async (req, res) => {
    res.json(await billingService.deletePlan(String(req.params.id)));
  })
);

subscriptionRouter.get(
  '/mine',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    try {
      const { companyId } = await getAuthorizedCompanyContext(
        req,
        req.query.companyId as string | undefined
      );
      res.json(await billingService.getCompanySubscription(companyId));
    } catch (err) {
      if ((err as { code?: string })?.code === 'NO_COMPANY') {
        res.json(null);
        return;
      }
      throw err;
    }
  })
);

subscriptionRouter.post(
  '/checkout',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    await assertVerifiedCompany(req, req.body?.companyId);
    const { companyId } = await getAuthorizedCompanyContext(req, req.body?.companyId);
    const order = await billingService.createOrder({
      companyId,
      planId: req.body?.planId,
      planName: req.body?.planName,
      basePriceInr: req.body?.basePriceInr,
      gstin: req.body?.gstin,
      couponCode: req.body?.couponCode,
      isIntraState: req.body?.isIntraState,
    });
    res.status(201).json(order);
  })
);

subscriptionRouter.post(
  '/cancel',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const { companyId } = await getAuthorizedCompanyContext(req, req.body?.companyId);
    res.json(
      await billingService.cancelSubscription(companyId, {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.role,
      })
    );
  })
);

export const paymentRouter = Router();

paymentRouter.post(
  '/create-order',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    await assertVerifiedCompany(req, req.body?.companyId);
    const { companyId } = await getAuthorizedCompanyContext(req, req.body?.companyId);
    const order = await billingService.createOrder({
      companyId,
      planId: req.body?.planId,
      planName: req.body?.planName,
      basePriceInr: req.body?.basePriceInr,
      gstin: req.body?.gstin,
      couponCode: req.body?.couponCode,
      isIntraState: req.body?.isIntraState,
    });
    res.status(201).json(order);
  })
);

paymentRouter.post(
  '/verify',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    let authorizedCompanyId: string | undefined;
    if (req.auth!.role !== 'admin') {
      const ctx = await getAuthorizedCompanyContext(req);
      authorizedCompanyId = ctx.companyId;
    }
    const txn = await billingService.verifyAndCapturePayment(
      {
        orderId: String(req.body?.orderId || ''),
        paymentId: req.body?.paymentId,
        signature: req.body?.signature,
        planId: req.body?.planId,
      },
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.role,
        companyId: authorizedCompanyId,
      }
    );
    res.json(txn);
  })
);

paymentRouter.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const rawBody =
      req.rawBody ||
      (typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    res.json(await billingService.handleWebhook(rawBody, signature));
  })
);

