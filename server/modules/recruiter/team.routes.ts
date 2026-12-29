import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { requireAuth } from '../../core/middleware/auth';
import { requireVerifiedCompany } from '../../core/middleware/companyAccess';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { auditService } from '../audit/audit.service';
import { RefreshTokenModel } from '../auth/refreshToken.model';
import { EmployerSubscriptionModel, SubscriptionPlanModel } from '../billing/billing.model';
import { CompanyModel } from '../companies/company.model';
import { appUrl } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { UserModel } from '../users/user.model';

export const recruiterTeamRouter = Router();

export interface RecruiterPermissions {
  canPostJobs: boolean;
  canSearchCandidates: boolean;
  canDownloadResumes: boolean;
  canScheduleInterviews: boolean;
}

const DEFAULT_PERMISSIONS: RecruiterPermissions = {
  canPostJobs: true,
  canSearchCandidates: true,
  canDownloadResumes: true,
  canScheduleInterviews: true,
};

async function getCompanyForActor(userId: string, requestedCompanyId?: string) {
  const actor = await UserModel.findOne({ id: userId }).lean();
  const actorCompanyId = (actor as Record<string, unknown> | null)?.companyId as string | undefined;
  const companyId = actor?.role === 'admin' && requestedCompanyId ? requestedCompanyId : actorCompanyId;
  if (!companyId) throw new AppError('No company linked to this account', 400, 'NO_COMPANY');
  const company = await CompanyModel.findOne({ id: companyId }).lean();
  if (!company) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
  return { actor: actor as Record<string, unknown>, company: company as Record<string, unknown> };
}

recruiterTeamRouter.get(
  '/',
  requireAuth,
  requireRole('employer', 'agency', 'recruiter', 'admin'),
  asyncHandler(async (req, res) => {
    const { company } = await getCompanyForActor(
      req.auth!.userId,
      req.query.companyId as string | undefined
    );
    const members = Array.isArray(company.teamMembers) ? company.teamMembers : [];
    res.json({
      companyId: company.id,
      companyName: company.name,
      members,
    });
  })
);

const inviteSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email(),
  teamRole: z.enum(['owner', 'recruiter', 'viewer']).default('recruiter'),
  password: z.string().min(6).optional(),
  permissions: z
    .object({
      canPostJobs: z.boolean().optional(),
      canSearchCandidates: z.boolean().optional(),
      canDownloadResumes: z.boolean().optional(),
      canScheduleInterviews: z.boolean().optional(),
    })
    .optional(),
});

recruiterTeamRouter.post(
  '/',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  requireVerifiedCompany(),
  validateBody(inviteSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof inviteSchema>;
    const { company } = await getCompanyForActor(req.auth!.userId);
    const email = body.email.trim().toLowerCase();
    const displayName = body.name?.trim() || email.split('@')[0];

    const permissions: RecruiterPermissions = {
      canPostJobs: body.permissions?.canPostJobs ?? body.teamRole !== 'viewer',
      canSearchCandidates: body.permissions?.canSearchCandidates ?? true,
      canDownloadResumes: body.permissions?.canDownloadResumes ?? body.teamRole !== 'viewer',
      canScheduleInterviews: body.permissions?.canScheduleInterviews ?? body.teamRole !== 'viewer',
    };

    const existingMembers = Array.isArray(company.teamMembers)
      ? (company.teamMembers as Record<string, unknown>[])
      : [];
    const filtered = existingMembers.filter((m) => String(m.email).toLowerCase() !== email);

    const [activeSub, paidPlansEnabled] = await Promise.all([
      EmployerSubscriptionModel.findOne({
        companyId: String(company.id),
        status: 'active',
      })
        .sort({ createdAt: -1 })
        .lean(),
      auditService.isPaidPlansEnabled(),
    ]);
    if (paidPlansEnabled && activeSub && existingMembers.length === filtered.length) {
      const plan = await SubscriptionPlanModel.findOne({
        id: String((activeSub as Record<string, unknown>).planId),
      }).lean();
      const seatLimit = Number((plan as Record<string, unknown> | null)?.recruiterSeats ?? 3);
      if (filtered.length >= seatLimit) {
        throw new AppError(
          `Recruiter seat limit (${seatLimit}) reached on your current plan.`,
          402,
          'SEAT_LIMIT_REACHED'
        );
      }
    }

    let user = await UserModel.findOne({ email }).lean();
    let memberUserId = user ? String((user as Record<string, unknown>).id) : '';
    if (!user) {
      memberUserId = `user-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const passwordHash = await bcrypt.hash(body.password || 'Recruiter@2026', 10);
      await UserModel.create({
        id: memberUserId,
        name: displayName,
        email,
        passwordHash,
        authProvider: 'local',
        role: 'recruiter',
        companyId: String(company.id),
        employerTeamRole: body.teamRole,
        avatarInitials: displayName.slice(0, 2).toUpperCase(),
        verified: true,
        blocked: false,
        createdAt: new Date().toISOString(),
      });
    } else {
      await UserModel.updateOne(
        { id: memberUserId },
        { $set: { companyId: String(company.id), employerTeamRole: body.teamRole } }
      );
    }
    const newMember = {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      userId: memberUserId,
      name: displayName,
      email,
      role: body.teamRole,
      permissions: body.teamRole === 'owner' ? DEFAULT_PERMISSIONS : permissions,
      status: 'active',
      addedAt: new Date().toISOString(),
    };

    const nextMembers = [...filtered, newMember];
    await CompanyModel.updateOne({ id: company.id }, { $set: { teamMembers: nextMembers } });

    eventBus.emitAudit({
      actorId: req.auth!.userId,
      actorEmail: req.auth!.email,
      actorRole: req.auth!.role,
      action: 'INVITE_RECRUITER',
      targetType: 'company',
      targetId: String(company.id),
      target: `${email} (${body.teamRole})`,
    });

    await notificationService.notifyUsers({
      userIds: [memberUserId],
      eventKey: 'team.member_invited',
      category: 'system',
      type: 'system',
      soundCue: 'success',
      title: `Added to ${company.name} Team`,
      body: `You were invited as a ${body.teamRole} on ${company.name}'s Employer Portal.`,
      link: '/employer',
      email: {
        subject: `You're invited to ${company.name} on JobzNext`,
        heading: 'Recruiter Team Invitation',
        bodyHtml: `<p>Hi ${displayName},</p><p>You have been added as a <strong>${body.teamRole}</strong> on <strong>${company.name}</strong>'s JobzNext Employer Portal.</p><p>Sign in with <strong>${email}</strong>${!user ? ' (temporary password: <code>Recruiter@2026</code>)' : ''}.</p>`,
        ctaLabel: 'Open Employer Portal',
        ctaUrl: appUrl('/employer'),
      },
    });

    res.status(201).json({ member: newMember, members: nextMembers });
  })
);

recruiterTeamRouter.patch(
  '/:memberId',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  requireVerifiedCompany(),
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.memberId);
    const { company } = await getCompanyForActor(req.auth!.userId);
    const existingMembers = Array.isArray(company.teamMembers)
      ? (company.teamMembers as Record<string, unknown>[])
      : [];

    let found = false;
    let targetMember: Record<string, unknown> | null = null;
    const nextMembers = existingMembers.map((m) => {
      if (m.id === memberId || m.userId === memberId || m.email === memberId) {
        found = true;
        targetMember = {
          ...m,
          ...(req.body?.role ? { role: req.body.role } : {}),
          ...(req.body?.permissions ? { permissions: req.body.permissions } : {}),
          ...(req.body?.status ? { status: req.body.status } : {}),
        };
        return targetMember;
      }
      return m;
    });
    if (!found) throw new AppError('Recruiter member not found', 404, 'MEMBER_NOT_FOUND');

    await CompanyModel.updateOne({ id: company.id }, { $set: { teamMembers: nextMembers } });
    if (targetMember && (targetMember as Record<string, unknown>).userId) {
      const uid = String((targetMember as Record<string, unknown>).userId);
      await notificationService.notifyUsers({
        userIds: [uid],
        eventKey: 'team.member_updated',
        category: 'system',
        type: 'system',
        title: `Team Permissions Updated — ${company.name}`,
        body: `Your role or permissions on ${company.name} were updated.`,
        link: '/employer/company',
        email: {
          subject: `Your role on ${company.name} was updated`,
          heading: 'Employer Team Access Updated',
          bodyHtml: `<p>Your team role/permissions on <strong>${company.name}</strong> were updated by an account administrator.</p>`,
          ctaLabel: 'View Employer Workspace',
          ctaUrl: appUrl('/employer/company'),
        },
      });
    }
    res.json({ members: nextMembers });
  })
);

recruiterTeamRouter.delete(
  '/:memberId',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  requireVerifiedCompany(),
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.memberId);
    const { company } = await getCompanyForActor(req.auth!.userId);
    const existingMembers = Array.isArray(company.teamMembers)
      ? (company.teamMembers as Record<string, unknown>[])
      : [];
    const removed = existingMembers.find(
      (m) => m.id === memberId || m.userId === memberId || m.email === memberId
    );
    const nextMembers = existingMembers.filter(
      (m) => m.id !== memberId && m.userId !== memberId && m.email !== memberId
    );
    await CompanyModel.updateOne({ id: company.id }, { $set: { teamMembers: nextMembers } });
    if (removed?.userId) {
      const removedUserId = String(removed.userId);
      const now = new Date();
      await Promise.all([
        UserModel.updateOne(
          { id: removedUserId, companyId: String(company.id), role: 'recruiter' },
          { $unset: { companyId: '', employerTeamRole: '' }, $set: { tokensRevokedAt: now, sessions: [] } }
        ),
        RefreshTokenModel.updateMany(
          { userId: removedUserId, revokedAt: null },
          { $set: { revokedAt: now } }
        ),
        notificationService.notifyUsers({
          userIds: [removedUserId],
          eventKey: 'team.member_removed',
          category: 'system',
          type: 'system',
          title: `Removed from ${company.name}`,
          body: `Your team access to ${company.name} has been removed.`,
          link: '/login',
          email: {
            subject: `Team access removed — ${company.name}`,
            heading: 'Recruiter Team Access Removed',
            bodyHtml: `<p>Your recruiter access for <strong>${company.name}</strong> on JobzNext has been removed.</p>`,
          },
        }),
      ]);
    }
    res.json({ members: nextMembers });
  })
);

