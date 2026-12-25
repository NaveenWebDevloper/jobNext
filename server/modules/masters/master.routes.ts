import { Router } from 'express';
import { requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { masterService } from './master.service';

export const masterRouter = Router();

masterRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeInactive = req.query.all === 'true';
    if (!includeInactive) {
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    }
    const data = await masterService.listAll(includeInactive);
    res.json(data);
  })
);

masterRouter.post(
  '/',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const created = await masterService.createItem(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(created);
  })
);

masterRouter.patch(
  '/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const updated = await masterService.updateItem(String(req.params.id), req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

masterRouter.delete(
  '/:id',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const result = await masterService.deleteItem(String(req.params.id), {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(result);
  })
);

