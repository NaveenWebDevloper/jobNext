import { Router } from 'express';
import { env } from '../../core/env';
import { requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole } from '../../core/middleware/rbac';
import { asyncHandler } from '../../core/middleware/validate';
import { auditService } from '../audit/audit.service';
import { cmsService } from './cms.service';

export const cmsRouter = Router();

cmsRouter.get(
  '/bootstrap',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    const [sections, banners, settings, blogs] = await Promise.all([
      cmsService.listSections(),
      cmsService.listBanners(),
      auditService.getSettings().catch(() => ({ featureFlags: {} } as Record<string, unknown>)),
      cmsService.listBlogs(false, { summaryOnly: true }),
    ]);
    res.json({
      sections,
      cmsSections: sections,
      banners,
      blogs,
      featureFlags: settings.featureFlags || {},
      googleClientId: env.GOOGLE_CLIENT_ID || null,
      realtimeSocket: env.ENABLE_SOCKET_IO,
    });
  })
);

cmsRouter.get(
  '/sections',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(await cmsService.listSections());
  })
);

cmsRouter.put(
  '/sections',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await cmsService.saveSections(req.body?.sections || [], {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(saved);
  })
);

cmsRouter.get(
  '/banners',
  asyncHandler(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.json(await cmsService.listBanners());
  })
);

cmsRouter.post(
  '/banners',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await cmsService.upsertBanner(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

cmsRouter.delete(
  '/banners/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    res.json(await cmsService.deleteBanner(String(req.params.id)));
  })
);

cmsRouter.post(
  '/banners/:id/track',
  asyncHandler(async (req, res) => {
    const field = req.body?.action === 'click' ? 'clicks' : 'impressions';
    await (await import('./cms.model')).PromoBannerModel.updateOne(
      { id: String(req.params.id) },
      { $inc: { [field]: 1 } }
    );
    res.json({ ok: true });
  })
);

cmsRouter.get(
  '/blogs',
  asyncHandler(async (req, res) => {
    if (req.query.all !== 'true') {
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    }
    res.json(await cmsService.listBlogs(req.query.all === 'true'));
  })
);

cmsRouter.post(
  '/blogs',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    const saved = await cmsService.upsertBlog(req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(saved);
  })
);

cmsRouter.delete(
  '/blogs/:id',
  requireAuth,
  requireAdminSubRole('super_admin', 'content_editor'),
  asyncHandler(async (req, res) => {
    res.json(await cmsService.deleteBlog(String(req.params.id)));
  })
);

cmsRouter.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    res.json(
      await cmsService.listReviews(
        req.query.companyId as string | undefined,
        req.query.all === 'true'
      )
    );
  })
);

cmsRouter.post(
  '/reviews',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.status(201).json(await cmsService.createReview(req.body || {}));
  })
);

cmsRouter.patch(
  '/reviews/:id/moderate',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator'),
  asyncHandler(async (req, res) => {
    res.json(await cmsService.moderateReview(String(req.params.id), req.body?.moderationStatus));
  })
);

cmsRouter.get(
  '/interviews',
  asyncHandler(async (req, res) => {
    res.json(
      await cmsService.listInterviews(
        req.query.companyId as string | undefined,
        req.query.all === 'true'
      )
    );
  })
);

cmsRouter.patch(
  '/interviews/:id/moderate',
  requireAuth,
  requireAdminSubRole('super_admin', 'moderator'),
  asyncHandler(async (req, res) => {
    res.json(await cmsService.moderateInterview(String(req.params.id), req.body?.moderationStatus));
  })
);

