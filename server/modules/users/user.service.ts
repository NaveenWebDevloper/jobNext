import bcrypt from 'bcryptjs';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { UserModel } from './user.model';

function stripInternal<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, passwordHash, ...rest } = doc;
  return rest;
}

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
      const regex = { $regex: params.q, $options: 'i' };
      query.$or = [{ name: regex }, { email: regex }, { phone: regex }, { id: regex }];
    }

    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 25));

    const [items, total] = await Promise.all([
      UserModel.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(query),
    ]);

    return {
      items: items.map((u) => stripInternal(u as Record<string, unknown>)),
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

    const passwordHash = data.password ? await bcrypt.hash(data.password, 10) : undefined;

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
      safePatch.passwordHash = await bcrypt.hash(safePatch.password, 10);
    }
    delete safePatch.password;
    delete safePatch.id;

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
    const updated = await UserModel.findOneAndUpdate(
      { id },
      { $set: { blocked, blockedReason: blocked ? reason || 'Policy violation' : undefined } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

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
    const updated = await UserModel.findOneAndUpdate(
      { id },
      { $set: { sessions: [] } },
      { new: true }
    ).lean();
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

  async searchCandidates(params: { q?: string; district?: string; skill?: string }) {
    const query: Record<string, unknown> = { role: 'jobseeker', blocked: false };
    if (params.district) {
      query['seekerProfile.district'] = params.district;
    }
    if (params.skill) {
      query['seekerProfile.skills'] = { $regex: params.skill, $options: 'i' };
    }
    if (params.q) {
      const regex = { $regex: params.q, $options: 'i' };
      query.$or = [
        { name: regex },
        { 'seekerProfile.headline': regex },
        { 'seekerProfile.skills': regex },
      ];
    }
    const items = await UserModel.find(query).limit(50).lean();
    return items.map((u) => stripInternal(u as Record<string, unknown>));
  },
};

