import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { assertVerifiedCompany, getAuthorizedCompanyContext } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { UserModel } from '../users/user.model';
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

subscriptionRouter.post(
  '/plans',
  requireAuth,
  requireAdminSubRole('super_admin', 'finance'),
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
    const user = await UserModel.findOne({ id: req.auth!.userId }).lean();
    const companyId = String(
      (req.query.companyId as string) || (user as Record<string, unknown> | null)?.companyId || ''
    );
    if (!companyId) {
      res.json(null);
      return;
    }
    res.json(await billingService.getCompanySubscription(companyId));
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
      }
    );
    res.json(txn);
  })
);

paymentRouter.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const rawBody =
      typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    res.json(await billingService.handleWebhook(rawBody, signature));
  })
);

