import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../core/env';
import { requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { auditService } from './audit.service';

export const auditRouter = Router();

// Public settings endpoint (non-sensitive flags & branding)
auditRouter.get(
  '/public-config',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    try {
      const settings = await auditService.getSettings();
      res.json({
        siteName: settings.siteName,
        taglineEn: settings.taglineEn,
        taglineTe: settings.taglineTe,
        supportEmail: settings.supportEmail,
        grievanceEmail: settings.grievanceEmail,
        supportPhone: settings.supportPhone,
        maintenanceMode: settings.maintenanceMode,
        maintenanceMessage: settings.maintenanceMessage,
        aiEnabled: settings.aiEnabled,
        dpdpConsentText: settings.dpdpConsentText,
        featureFlags: settings.featureFlags,
        googleClientId: env.GOOGLE_CLIENT_ID || null,
        realtimeSocket: env.ENABLE_SOCKET_IO,
      });
    } catch {
      res.json({
        siteName: 'JobzNext',
        aiEnabled: true,
        featureFlags: {},
        googleClientId: env.GOOGLE_CLIENT_ID || null,
        realtimeSocket: env.ENABLE_SOCKET_IO,
      });
    }
  })
);

auditRouter.get(
  '/logs',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const result = await auditService.listLogs({
      actorEmail: req.query.actorEmail as string | undefined,
      action: req.query.action as string | undefined,
      targetType: req.query.targetType as string | undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 50,
    });
    res.json(result);
  })
);

auditRouter.get(
  '/settings',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const settings = await auditService.getSettings();
    res.json(settings);
  })
);

const updateSettingsSchema = z.record(z.string(), z.unknown());

auditRouter.patch(
  '/settings',
  requireAuth,
  requireAdminSubRole('super_admin'),
  validateBody(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const updated = await auditService.updateSettings(req.body, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

