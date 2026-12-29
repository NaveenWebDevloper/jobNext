import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../core/middleware/auth';
import { requireRecruiterPermission, requireVerifiedCompany } from '../../core/middleware/companyAccess';
import { requireAdminSubRole, requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { JobModel } from '../jobs/job.model';
import { normalizeNotificationPrefs } from '../notifications/notification.service';
import { UserModel } from './user.model';
import { userService } from './user.service';

export const userRouter = Router();

// Candidate search for verified Employers & Admins
userRouter.get(
  '/candidates',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  requireVerifiedCompany(),
  requireRecruiterPermission('canSearchCandidates'),
  asyncHandler(async (req, res) => {
    const candidates = await userService.searchCandidates({
      q: req.query.q as string | undefined,
      district: req.query.district as string | undefined,
      skill: req.query.skill as string | undefined,
      callerRole: req.auth!.role,
    });
    res.json(candidates);
  })
);

const profilePatchSchema = z.record(z.string(), z.unknown());

// Update own seeker profile
userRouter.patch(
  '/me/profile',
  requireAuth,
  validateBody(profilePatchSchema),
  asyncHandler(async (req, res) => {
    const updated = await userService.updateSeekerProfile(req.auth!.userId, req.body || {});
    res.json(updated);
  })
);

const preferencesSchema = z.object({
  language: z.enum(['en', 'te']).optional(),
  consent: z.record(z.string(), z.unknown()).optional(),
  consents: z.record(z.string(), z.unknown()).optional(),
  notificationPreferences: z.record(z.string(), z.unknown()).optional(),
  name: z.string().min(1).max(120).optional(),
  savedJobIds: z.array(z.string()).max(200).optional(),
  recentlyViewedJobIds: z.array(z.string()).max(50).optional(),
  followedCompanyIds: z.array(z.string()).max(200).optional(),
});

// Update own preferences (language, consents, notificationPreferences)
userRouter.patch(
  '/me/preferences',
  requireAuth,
  validateBody(preferencesSchema),
  asyncHandler(async (req, res) => {
    const allowed: Record<string, unknown> = {};
    if (req.body?.language) allowed.language = req.body.language;
    if (req.body?.consent) allowed.consent = req.body.consent;
    if (req.body?.consents) allowed.consent = req.body.consents;
    if (req.body?.notificationPreferences) {
      allowed.notificationPreferences = normalizeNotificationPrefs(req.body.notificationPreferences);
    }
    if (req.body?.name) allowed.name = req.body.name;
    let savedJobDelta: { added: string[]; removed: string[] } | null = null;
    if (Array.isArray(req.body?.savedJobIds)) {
      const nextSaved: string[] = Array.from(
        new Set((req.body.savedJobIds as unknown[]).map((v) => String(v)).filter(Boolean))
      );
      allowed.savedJobIds = nextSaved;
      const cur = await UserModel.findOne({ id: req.auth!.userId }).select('savedJobIds').lean();
      const prevSaved = new Set<string>(
        Array.isArray((cur as Record<string, unknown> | null)?.savedJobIds)
          ? ((cur as Record<string, unknown>).savedJobIds as string[]).map(String)
          : []
      );
      const nextSet = new Set(nextSaved);
      savedJobDelta = {
        added: nextSaved.filter((id) => !prevSaved.has(id)),
        removed: Array.from(prevSaved).filter((id) => !nextSet.has(id)),
      };
    }
    if (Array.isArray(req.body?.recentlyViewedJobIds)) {
      allowed.recentlyViewedJobIds = Array.from(new Set(req.body.recentlyViewedJobIds)).slice(0, 30);
    }
    if (Array.isArray(req.body?.followedCompanyIds)) {
      allowed.followedCompanyIds = Array.from(new Set(req.body.followedCompanyIds)).slice(0, 100);
    }
    const updated = await userService.updateUser(req.auth!.userId, allowed, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.role,
    });
    if (savedJobDelta) {
      await Promise.all([
        savedJobDelta.added.length > 0
          ? JobModel.updateMany({ id: { $in: savedJobDelta.added } }, { $inc: { savedCount: 1 } })
          : Promise.resolve(),
        savedJobDelta.removed.length > 0
          ? JobModel.updateMany(
              { id: { $in: savedJobDelta.removed }, savedCount: { $gt: 0 } },
              { $inc: { savedCount: -1 } }
            )
          : Promise.resolve(),
      ]);
    }
    res.json(updated);
  })
);

const notificationPrefsSchema = z.object({
  inApp: z.boolean().optional(),
  email: z.boolean().optional(),
  browserPush: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  categories: z
    .object({
      applications: z.boolean().optional(),
      interviews: z.boolean().optional(),
      messages: z.boolean().optional(),
      jobAlerts: z.boolean().optional(),
      profileViews: z.boolean().optional(),
      billing: z.boolean().optional(),
      security: z.boolean().optional(),
      system: z.boolean().optional(),
    })
    .optional(),
});

userRouter.patch(
  '/me/notification-preferences',
  requireAuth,
  validateBody(notificationPrefsSchema),
  asyncHandler(async (req, res) => {
    const existing = await userService.findById(req.auth!.userId);
    const current = normalizeNotificationPrefs(existing?.notificationPreferences);
    const body = req.body as z.infer<typeof notificationPrefsSchema>;
    const merged = normalizeNotificationPrefs({
      ...current,
      ...body,
      categories: {
        ...current.categories,
        ...(body.categories || {}),
      },
    });
    const updated = await userService.updateUser(
      req.auth!.userId,
      { notificationPreferences: merged },
      { id: req.auth!.userId, email: req.auth!.email, role: req.auth!.role }
    );
    res.json(updated);
  })
);

const tourProgressSchema = z.object({
  completedTours: z.array(z.string()).max(30).optional(),
  dismissedCoachMarks: z.array(z.string()).max(50).optional(),
  skippedAll: z.boolean().optional(),
  checklistDismissed: z.boolean().optional(),
});

userRouter.patch(
  '/me/tour-progress',
  requireAuth,
  validateBody(tourProgressSchema),
  asyncHandler(async (req, res) => {
    const existing = await userService.findById(req.auth!.userId);
    const cur = ((existing as Record<string, unknown> | null)?.tourProgress as Record<string, unknown>) || {};
    const body = req.body as z.infer<typeof tourProgressSchema>;
    const merged = {
      completedTours: Array.isArray(body.completedTours)
        ? Array.from(new Set(body.completedTours))
        : Array.isArray(cur.completedTours)
          ? cur.completedTours
          : [],
      dismissedCoachMarks: Array.isArray(body.dismissedCoachMarks)
        ? Array.from(new Set(body.dismissedCoachMarks))
        : Array.isArray(cur.dismissedCoachMarks)
          ? cur.dismissedCoachMarks
          : [],
      skippedAll: body.skippedAll !== undefined ? body.skippedAll : Boolean(cur.skippedAll),
      checklistDismissed:
        body.checklistDismissed !== undefined
          ? body.checklistDismissed
          : Boolean(cur.checklistDismissed),
    };
    const updated = await userService.updateUser(
      req.auth!.userId,
      { tourProgress: merged },
      { id: req.auth!.userId, email: req.auth!.email, role: req.auth!.role }
    );
    res.json(updated);
  })
);

// Admin User Management endpoints
userRouter.get(
  '/',
  requireAuth,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const result = await userService.listUsers({
      q: req.query.q as string | undefined,
      role: req.query.role as string | undefined,
      blocked: req.query.blocked as string | undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
    });
    res.json(result);
  })
);

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(['jobseeker', 'employer', 'agency', 'admin']),
  adminSubRole: z.string().optional(),
  password: z.string().min(6).optional(),
  verified: z.boolean().optional(),
  companyId: z.string().optional(),
});

userRouter.post(
  '/',
  requireAuth,
  requireAdminSubRole('super_admin'),
  validateBody(createUserSchema),
  asyncHandler(async (req, res) => {
    const created = await userService.createUser(req.body, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.status(201).json(created);
  })
);

userRouter.patch(
  '/:id',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const updated = await userService.updateUser(String(req.params.id), req.body || {}, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

userRouter.post(
  '/:id/block',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const { blocked, reason } = req.body || {};
    const updated = await userService.toggleBlock(String(req.params.id), Boolean(blocked), reason, {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

userRouter.delete(
  '/:id',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const targetId = String(req.params.id);
    if (targetId === req.auth!.userId) {
      res.status(400).json({ error: 'Cannot delete your own admin account' });
      return;
    }
    res.json(
      await userService.deleteUser(targetId, {
        id: req.auth!.userId,
        email: req.auth!.email,
        role: req.auth!.adminSubRole || req.auth!.role,
      })
    );
  })
);

userRouter.post(
  '/:id/revoke-sessions',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const updated = await userService.revokeSessions(String(req.params.id), {
      id: req.auth!.userId,
      email: req.auth!.email,
      role: req.auth!.adminSubRole || req.auth!.role,
    });
    res.json(updated);
  })
);

