import bcrypt from 'bcryptjs';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { fileStorage } from '../../core/storage';
import { RefreshTokenModel } from '../auth/refreshToken.model';
import { CompanyModel } from '../companies/company.model';
import { NotificationModel } from '../messaging/messaging.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { CandidateDocumentModel } from './candidateDocument.model';
import { UserModel } from './user.model';

function stripInternal<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, passwordHash, ...rest } = doc;
  return rest;
}

const USER_LIST_PROJECTION =
  '-passwordHash -resumes -sessions -tourProgress -consent -notificationPreferences -profile.workExperience -profile.projects -profile.educationList';

export const userService = {
  async findById(id: string) {
    const doc = await UserModel.findOne({ id }).lean();
    return doc ? stripInternal(doc as Record<string, unknown>) : null;
  },

  async listUsers(params: {
    q?: string;
    role?: string;
    blocked?: string;
    page?: number;
    limit?: number;
  }) {
    const query: Record<string, unknown> = {};
    if (params.role && params.role !== 'all') {
      query.role = params.role;
    }
    if (params.blocked === 'true') query.blocked = true;
    if (params.blocked === 'false') query.blocked = false;
    if (params.q) {
      const escaped = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = { $regex: escaped, $options: 'i' };
      query.$or = [{ name: regex }, { email: regex }, { phone: regex }, { id: regex }];
    }

    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 25));

    const [items, total] = await Promise.all([
      UserModel.find(query)
        .select(USER_LIST_PROJECTION)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(query),
    ]);

    const companyIds = Array.from(
      new Set(
        items
          .map((u) => (u as Record<string, unknown>).companyId)
          .filter((cid): cid is string => Boolean(cid))
      )
    );
    const companies =
      companyIds.length > 0
        ? await CompanyModel.find({ id: { $in: companyIds } })
            .select('id name logoUrl logoInitials logoColor')
            .lean()
        : [];
    const compMap = new Map(
      companies.map((c) => [String((c as Record<string, unknown>).id), c as Record<string, unknown>])
    );

    return {
      items: items.map((u) => {
        const cleaned = stripInternal(u as Record<string, unknown>);
        const cid = cleaned.companyId ? String(cleaned.companyId) : undefined;
        const comp = cid ? compMap.get(cid) : undefined;
        if (!comp) return cleaned;
        return {
          ...cleaned,
          companyName: comp.name ? String(comp.name) : undefined,
          companyLogoUrl: comp.logoUrl ? String(comp.logoUrl) : undefined,
          companyLogoInitials: comp.logoInitials ? String(comp.logoInitials) : undefined,
          companyLogoColor: comp.logoColor ? String(comp.logoColor) : undefined,
        };
      }),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async createUser(
    data: {
      name: string;
      email: string;
      phone?: string;
      role: 'jobseeker' | 'employer' | 'agency' | 'admin';
      adminSubRole?: string;
      password?: string;
      verified?: boolean;
      companyId?: string;
    },
    actor: { id: string; email: string; role: string }
  ) {
    const existing = await UserModel.findOne({
      $or: [
        ...(data.email ? [{ email: data.email }] : []),
        ...(data.phone ? [{ phone: data.phone }] : []),
      ],
    }).lean();
    if (existing) {
      throw new AppError('A user with this email or phone already exists', 409, 'USER_EXISTS');
    }

    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const initials = data.name
      .split(' ')
      .slice(0, 2)
      .map((s) => s[0] || '')
      .join('')
      .toUpperCase();

    const passwordHash = data.password ? await bcrypt.hash(data.password, 12) : undefined;

    const created = await UserModel.create({
      id,
      name: data.name,
      email: data.email,
      phone: data.phone || '',
      role: data.role,
      adminSubRole: data.role === 'admin' ? data.adminSubRole || 'moderator' : undefined,
      passwordHash,
      avatarInitials: initials || 'JN',
      verified: Boolean(data.verified),
      blocked: false,
      companyId: data.companyId,
      createdAt: new Date().toISOString(),
    });

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'CREATE_USER',
      targetType: 'user',
      targetId: id,
      target: `${data.name} (${data.role})`,
      afterSummary: `email=${data.email}`,
    });

    await notificationService.notifyUsers({
      userIds: [id],
      eventKey: 'auth.admin_created_user',
      category: 'security',
      type: 'system',
      soundCue: 'success',
      title: 'Your JobzNext Account Has Been Created',
      body: `Welcome ${data.name}! Your ${data.role} account is ready.`,
      link: '/login',
      email:
        data.role === 'employer' || data.role === 'agency'
          ? emailTemplates.welcomeEmployer(data.name)
          : emailTemplates.welcomeSeeker(data.name),
    });

    return created.toJSON();
  },

  async updateUser(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const before = await this.findById(id);
    if (!before) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const safePatch: Record<string, unknown> = { ...patch };
    if (typeof safePatch.password === 'string' && safePatch.password.length >= 6) {
      safePatch.passwordHash = await bcrypt.hash(safePatch.password, 12);
    }
    delete safePatch.password;
    delete safePatch.id;
    delete safePatch._id;

    const updated = await UserModel.findOneAndUpdate({ id }, { $set: safePatch }, { new: true }).lean();
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_USER',
      targetType: 'user',
      targetId: id,
      target: String(before.name || id),
      beforeSummary: `role=${before.role}, blocked=${before.blocked}`,
      afterSummary: Object.keys(safePatch).join(', '),
    });

    return stripInternal(updated as Record<string, unknown>);
  },

  async toggleBlock(
    id: string,
    blocked: boolean,
    reason: string | undefined,
    actor: { id: string; email: string; role: string }
  ) {
    if (id === actor.id) {
      throw new AppError('You cannot block your own account', 400, 'SELF_BLOCK_FORBIDDEN');
    }
    const now = new Date();
    const updated = await UserModel.findOneAndUpdate(
      { id },
      {
        $set: {
          blocked,
          blockedReason: blocked ? reason || 'Policy violation' : undefined,
          ...(blocked ? { tokensRevokedAt: now, sessions: [] } : {}),
        },
      },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (blocked) {
      await RefreshTokenModel.updateMany(
        { userId: id, revokedAt: null },
        { $set: { revokedAt: now } }
      );
    }

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: blocked ? 'BLOCK_USER' : 'UNBLOCK_USER',
      targetType: 'user',
      targetId: id,
      target: String((updated as Record<string, unknown>).name || id),
      afterSummary: blocked ? reason || 'Blocked' : 'Unblocked',
    });

    const uObj = updated as Record<string, unknown>;
    if (blocked) {
      await notificationService.sendAdhocEmail(
        String(uObj.email || ''),
        'auth.user_blocked',
        emailTemplates.securityAlert(
          String(uObj.name || ''),
          'Account Suspended',
          `Your JobzNext account has been suspended. Reason: ${reason || 'Policy violation'}. Please contact support@jobznext.com if you believe this is an error.`
        ),
        id
      );
    } else {
      await notificationService.notifyUsers({
        userIds: [id],
        eventKey: 'auth.user_unblocked',
        category: 'security',
        type: 'system',
        soundCue: 'success',
        title: 'Account Reactivated',
        body: 'Your JobzNext account access has been restored.',
        link: '/login',
        email: emailTemplates.securityAlert(
          String(uObj.name || ''),
          'Account Reactivated',
          'Good news — your JobzNext account has been unblocked and restored.'
        ),
      });
    }

    return stripInternal(updated as Record<string, unknown>);
  },

  async updateSeekerProfile(userId: string, profilePatch: Record<string, unknown>) {
    const user = await UserModel.findOne({ id: userId }).lean();
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const existingProfile = ((user as Record<string, unknown>).profile as Record<string, unknown>) || {};
    const merged = { ...existingProfile, ...profilePatch };
    const updated = await UserModel.findOneAndUpdate(
      { id: userId },
      { $set: { profile: merged } },
      { new: true }
    ).lean();
    return stripInternal(updated as Record<string, unknown>);
  },

  async revokeSessions(id: string, actor: { id: string; email: string; role: string }) {
    const now = new Date();
    const [updated] = await Promise.all([
      UserModel.findOneAndUpdate(
        { id },
        { $set: { sessions: [], tokensRevokedAt: now } },
        { new: true }
      ).lean(),
      RefreshTokenModel.updateMany({ userId: id, revokedAt: null }, { $set: { revokedAt: now } }),
    ]);
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'REVOKE_USER_SESSIONS',
      targetType: 'user',
      targetId: id,
      target: String((updated as Record<string, unknown>).name || id),
    });

    return stripInternal(updated as Record<string, unknown>);
  },

  async deleteUser(id: string, actor: { id: string; email: string; role: string }) {
    if (id === actor.id) {
      throw new AppError('You cannot delete your own account', 400, 'SELF_DELETE_FORBIDDEN');
    }
    const deleted = await UserModel.findOneAndDelete({ id }).lean();
    if (!deleted) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const docs = await CandidateDocumentModel.find({ userId: id })
      .select('id storageProvider storageKey')
      .limit(100)
      .lean();
    await Promise.allSettled([
      ...docs
        .filter((d) => (d as Record<string, unknown>).storageKey)
        .map((d) =>
          fileStorage.deleteFile({
            storageProvider: String((d as Record<string, unknown>).storageProvider || 'mongo'),
            storageKey: String((d as Record<string, unknown>).storageKey || ''),
          })
        ),
      CandidateDocumentModel.deleteMany({ userId: id }),
      RefreshTokenModel.deleteMany({ userId: id }),
      NotificationModel.deleteMany({ userId: id }),
    ]);

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'DELETE_USER',
      targetType: 'user',
      targetId: id,
      target: String((deleted as Record<string, unknown>).email || id),
    });

    return { ok: true };
  },

  async searchCandidates(params: { q?: string; district?: string; skill?: string; callerRole?: string }) {
    const query: Record<string, unknown> = {
      role: 'jobseeker',
      blocked: false,
      ...(params.callerRole !== 'admin'
        ? {
            'profile.privacyMode': { $nin: ['hidden', 'applied_only'] },
            'profile.privacySettings.profileVisibility': { $nin: ['hidden', 'applied_only'] },
          }
        : {}),
    };
    if (params.district) {
      query.$and = [
        ...(Array.isArray(query.$and) ? (query.$and as Record<string, unknown>[]) : []),
        {
          $or: [
            { 'profile.currentDistrict': params.district },
            { 'seekerProfile.district': params.district },
          ],
        },
      ];
    }
    if (params.skill) {
      const escapedSkill = params.skill.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const skillRegex = { $regex: escapedSkill, $options: 'i' };
      query.$and = [
        ...(Array.isArray(query.$and) ? (query.$and as Record<string, unknown>[]) : []),
        {
          $or: [
            { 'profile.skills.name': skillRegex },
            { 'profile.skills': skillRegex },
            { 'seekerProfile.skills': skillRegex },
          ],
        },
      ];
    }
    if (params.q) {
      const escapedQ = params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = { $regex: escapedQ, $options: 'i' };
      query.$and = [
        ...(Array.isArray(query.$and) ? (query.$and as Record<string, unknown>[]) : []),
        {
          $or: [
            { name: regex },
            { 'profile.headline': regex },
            { 'profile.skills.name': regex },
            { 'seekerProfile.headline': regex },
            { 'seekerProfile.skills': regex },
          ],
        },
      ];
    }
    const items = await UserModel.find(query)
      .select('id name email phone avatarUrl avatarInitials avatarColor role verified blocked createdAt profile seekerProfile resumes.id resumes.name resumes.isDefault')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return items.map((u) => {
      const cleaned = stripInternal(u as Record<string, unknown>);
      if (params.callerRole !== 'admin') {
        const privacy = ((cleaned.profile as Record<string, unknown> | undefined)?.privacySettings as Record<string, unknown> | undefined) || {};
        if (privacy.showPhone === false) cleaned.phone = 'Hidden by candidate privacy';
        if (privacy.showEmail === false) cleaned.email = 'Hidden by candidate privacy';
      }
      return cleaned;
    });
  },
};

