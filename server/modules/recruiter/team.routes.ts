import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { sendNotificationEmail } from '../../core/mailer';
import { requireAuth } from '../../core/middleware/auth';
import { requireRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { EmployerSubscriptionModel, SubscriptionPlanModel } from '../billing/billing.model';
import { CompanyModel } from '../companies/company.model';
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

    const activeSub = await EmployerSubscriptionModel.findOne({
      companyId: String(company.id),
      status: 'active',
    })
      .sort({ createdAt: -1 })
      .lean();
    if (activeSub && existingMembers.length === filtered.length) {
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
      id: `rec-${Date.now()}`,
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

    if (!email.endsWith('.local')) {
      void sendNotificationEmail(
        email,
        `You're invited to ${company.name} on JobzNext`,
        `Recruiter Team Invitation`,
        `<p>Hi ${displayName},</p><p>You have been added as a <strong>${body.teamRole}</strong> on <strong>${company.name}</strong>'s JobzNext Employer Portal.</p><p>Sign in with <strong>${email}</strong>${!user ? ' (temporary password: <code>Recruiter@2026</code>)' : ''}.</p>`
      );
    }

    res.status(201).json({ member: newMember, members: nextMembers });
  })
);

recruiterTeamRouter.patch(
  '/:memberId',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.memberId);
    const { company } = await getCompanyForActor(req.auth!.userId);
    const existingMembers = Array.isArray(company.teamMembers)
      ? (company.teamMembers as Record<string, unknown>[])
      : [];

    let found = false;
    const nextMembers = existingMembers.map((m) => {
      if (m.id === memberId || m.userId === memberId || m.email === memberId) {
        found = true;
        return {
          ...m,
          ...(req.body?.role ? { role: req.body.role } : {}),
          ...(req.body?.permissions ? { permissions: req.body.permissions } : {}),
          ...(req.body?.status ? { status: req.body.status } : {}),
        };
      }
      return m;
    });
    if (!found) throw new AppError('Recruiter member not found', 404, 'MEMBER_NOT_FOUND');

    await CompanyModel.updateOne({ id: company.id }, { $set: { teamMembers: nextMembers } });
    res.json({ members: nextMembers });
  })
);

recruiterTeamRouter.delete(
  '/:memberId',
  requireAuth,
  requireRole('employer', 'agency', 'admin'),
  asyncHandler(async (req, res) => {
    const memberId = String(req.params.memberId);
    const { company } = await getCompanyForActor(req.auth!.userId);
    const existingMembers = Array.isArray(company.teamMembers)
      ? (company.teamMembers as Record<string, unknown>[])
      : [];
    const nextMembers = existingMembers.filter(
      (m) => m.id !== memberId && m.userId !== memberId && m.email !== memberId
    );
    await CompanyModel.updateOne({ id: company.id }, { $set: { teamMembers: nextMembers } });
    res.json({ members: nextMembers });
  })
);

