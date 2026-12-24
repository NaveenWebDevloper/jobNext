import { detectSpamSignals } from '../../../src/utils/domainLogic';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { ApplicationModel } from '../applications/application.model';
import { CompanyModel } from '../companies/company.model';
import { UserModel } from '../users/user.model';
import { MessageThreadModel, NotificationModel } from './messaging.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const messagingService = {
  async listThreads(userId: string) {
    const items = await MessageThreadModel.find({
      $or: [{ participantIds: userId }, { seekerId: userId }, { employerUserId: userId }],
    })
      .sort({ lastMessageAt: -1 })
      .lean();

    const companyIds = Array.from(
      new Set(items.map((t) => (t as Record<string, unknown>).companyId).filter((v): v is string => Boolean(v)))
    );
    const seekerIds = Array.from(
      new Set(items.map((t) => (t as Record<string, unknown>).seekerId).filter((v): v is string => Boolean(v)))
    );

    const [companies, seekers] = await Promise.all([
      companyIds.length > 0
        ? CompanyModel.find({ id: { $in: companyIds } }).select('id name logoUrl logoInitials logoColor').lean()
        : [],
      seekerIds.length > 0
        ? UserModel.find({ id: { $in: seekerIds } }).select('id avatarUrl avatarInitials avatarColor profile.photoUrl').lean()
        : [],
    ]);

    const compMap = new Map(companies.map((c) => [String((c as Record<string, unknown>).id), c as Record<string, unknown>]));
    const seekerMap = new Map(seekers.map((s) => [String((s as Record<string, unknown>).id), s as Record<string, unknown>]));

    return items.map((t) => {
      const cleaned = clean(t as Record<string, unknown>);
      const comp = cleaned.companyId ? compMap.get(String(cleaned.companyId)) : undefined;
      const seeker = cleaned.seekerId ? seekerMap.get(String(cleaned.seekerId)) : undefined;
      const seekerProf = (seeker?.profile as Record<string, unknown> | undefined) || {};
      return {
        ...cleaned,
        ...(comp
          ? {
              companyName: comp.name ? String(comp.name) : cleaned.companyName,
              companyLogoUrl: comp.logoUrl ? String(comp.logoUrl) : undefined,
              companyLogoInitials: comp.logoInitials ? String(comp.logoInitials) : undefined,
              companyLogoColor: comp.logoColor ? String(comp.logoColor) : undefined,
            }
          : {}),
        ...(seeker
          ? {
              seekerPhotoUrl: (seekerProf.photoUrl as string) || (seeker.avatarUrl as string) || undefined,
              seekerAvatarInitials: seeker.avatarInitials ? String(seeker.avatarInitials) : undefined,
              seekerAvatarColor: seeker.avatarColor ? String(seeker.avatarColor) : undefined,
            }
          : {}),
      };
    });
  },

  async findOrCreateThread(
    actor: { id: string; email: string; role: string },
    input: { seekerId: string; jobId?: string; jobTitle?: string }
  ) {
    const [actorUser, seekerUser] = await Promise.all([
      UserModel.findOne({ id: actor.id }).lean(),
      UserModel.findOne({ id: input.seekerId }).lean(),
    ]);
    if (!seekerUser) throw new AppError('Candidate not found', 404, 'USER_NOT_FOUND');

    const actorObj = (actorUser || {}) as Record<string, unknown>;
    const seekerObj = seekerUser as Record<string, unknown>;
    const companyId = actorObj.companyId ? String(actorObj.companyId) : undefined;
    const company = companyId ? await CompanyModel.findOne({ id: companyId }).lean() : null;
    const compObj = company as Record<string, unknown> | null;

    if (actor.role !== 'admin') {
      const hasApplied = companyId
        ? await ApplicationModel.findOne({ seekerId: input.seekerId, companyId }).lean()
        : null;
      if (!hasApplied && compObj?.verificationStatus !== 'approved') {
        throw new AppError(
          'Your company must be verified by Admin before initiating direct chats with Resdex candidates.',
          403,
          'COMPANY_UNVERIFIED'
        );
      }
    }

    const existingQuery: Record<string, unknown> = {
      seekerId: input.seekerId,
      ...(companyId ? { companyId } : { employerUserId: actor.id }),
      ...(input.jobId ? { jobId: input.jobId } : {}),
    };
    const existing = await MessageThreadModel.findOne(existingQuery).lean();
    if (existing) {
      return clean(existing as Record<string, unknown>);
    }

    const now = new Date().toISOString();
    const id = `thr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const created = await MessageThreadModel.create({
      id,
      participantIds: [actor.id, input.seekerId],
      seekerId: input.seekerId,
      seekerName: String(seekerObj.name || 'Candidate'),
      employerUserId: actor.id,
      companyId,
      companyName: String(compObj?.name || actorObj.name || 'Employer'),
      jobId: input.jobId || '',
      jobTitle: input.jobTitle || 'Direct Inquiry',
      messages: [],
      lastMessageAt: now,
    });
    return created.toJSON();
  },

  async sendMessage(threadId: string, senderId: string, senderRole: string, text: string) {
    const trimmed = String(text || '').trim();
    if (!trimmed) throw new AppError('Message text cannot be empty', 400, 'EMPTY_MESSAGE');

    const thread = await MessageThreadModel.findOne({ id: threadId }).lean();
    if (!thread) throw new AppError('Thread not found', 404, 'THREAD_NOT_FOUND');
    const t = thread as Record<string, unknown>;
    const participants = Array.isArray(t.participantIds) ? t.participantIds.map(String) : [];
    const allowedIds = new Set([
      ...participants,
      String(t.seekerId || ''),
      String(t.employerUserId || ''),
    ]);
    if (!allowedIds.has(senderId)) {
      throw new AppError('Not authorized to message in this thread', 403, 'FORBIDDEN');
    }

    const spamSignals = detectSpamSignals(trimmed);
    if (spamSignals.length > 0) {
      eventBus.emitAudit({
        actorId: senderId,
        actorEmail: senderId,
        actorRole: senderRole,
        action: 'BLOCKED_SCAM_MESSAGE',
        targetType: 'messaging',
        targetId: threadId,
        target: spamSignals.join(', '),
      });
      throw new AppError(
        'Message blocked by Zero-Fee Safety filter (prohibited fee/deposit keywords detected).',
        400,
        'SPAM_BLOCKED'
      );
    }

    const now = new Date().toISOString();
    const msg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderId,
      senderRole,
      text: trimmed,
      sentAt: now,
    };
    const updated = await MessageThreadModel.findOneAndUpdate(
      { id: threadId },
      { $push: { messages: msg }, $set: { lastMessageAt: now } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Thread not found', 404, 'THREAD_NOT_FOUND');

    const recipientIds = Array.from(allowedIds).filter((uid) => uid && uid !== senderId);
    eventBus.emitMessage({
      threadId,
      recipientUserIds: Array.from(allowedIds).filter(Boolean),
      message: msg,
    });

    for (const rid of recipientIds) {
      eventBus.emitNotification({
        userId: rid,
        title: `New message: ${t.jobTitle || t.companyName || 'Chat'}`,
        body: trimmed.slice(0, 120),
        type: 'message',
        link: rid === String(t.seekerId) ? '/dashboard/messages' : `/employer/messages?threadId=${threadId}`,
      });
    }

    return clean(updated as Record<string, unknown>);
  },

  async listNotifications(userId: string) {
    const items = await NotificationModel.find({ userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return items.map((n) => clean(n as Record<string, unknown>));
  },

  async markRead(id: string) {
    await NotificationModel.updateOne({ id }, { $set: { read: true } });
    return { ok: true };
  },

  async markAllRead(userId: string) {
    await NotificationModel.updateMany({ userId, read: false }, { $set: { read: true } });
    return { ok: true };
  },
};

eventBus.onNotification((payload) => {
  NotificationModel.create({
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    ...payload,
    read: false,
    createdAt: new Date().toISOString(),
  }).catch((err) => console.error('[NotificationEventBus Error]', err));
});

