import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { getAuthorizedCompanyContext } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { companyService } from './company.service';

export const companyRouter = Router();

companyRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await companyService.listCompanies({
      q: req.query.q as string | undefined,
      sector: req.query.sector as string | undefined,
      state: req.query.state as string | undefined,
      verificationStatus: req.query.verificationStatus as string | undefined,
    });
    res.json(items);
  })
);

companyRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const company = await companyService.getById(String(req.params.id), { publicView: true });
    res.json(company);
  })
);

companyRouter.patch(
  '/:id',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const { companyId } = await getAuthorizedCompanyContext(req, String(req.params.id));
    const isAdmin = req.auth!.role === 'admin';
    const updated = await companyService.updateCompany(
      companyId,
      req.body || {},
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      },
      { isAdmin }
    );
    res.json(updated);
  })
);

companyRouter.get(
  '/:id/documents',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const { companyId } = await getAuthorizedCompanyContext(req, String(req.params.id));
    res.json(await companyService.listCompanyDocuments(companyId));
  })
);

companyRouter.post(
  '/:id/submit-verification',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const { companyId } = await getAuthorizedCompanyContext(req, String(req.params.id));
    const updated = await companyService.submitVerification(companyId, req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

companyRouter.post(
  '/:id/verify',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator', 'sales_manager'),
  asyncHandler(async (req, res) => {
    const { status, notes } = req.body || {};
    const updated = await companyService.verifyCompany(
      String(req.params.id),
      status,
      notes,
      {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      }
    );
    res.json(updated);
  })
);

