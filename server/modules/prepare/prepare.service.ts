import { ttlCache } from '../../core/cache';
import { eventBus } from '../../core/events';
import { appUrl } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { ContestSessionModel, QuizTopicModel } from './prepare.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const prepareService = {
  async listQuizzes() {
    return ttlCache.getOrSet('prepare:quizzes', 120_000, async () => {
      const items = await QuizTopicModel.find({ active: true }).lean();
      return items.map((q) => clean(q as Record<string, unknown>));
    });
  },

  async upsertQuiz(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `quiz-${Date.now()}`;
    const doc = await QuizTopicModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('prepare:quizzes');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_QUIZ',
      targetType: 'prepare',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteQuiz(id: string) {
    await QuizTopicModel.findOneAndDelete({ id });
    ttlCache.invalidate('prepare:quizzes');
    return { ok: true };
  },

  async listContests() {
    return ttlCache.getOrSet('prepare:contests', 60_000, async () => {
      const items = await ContestSessionModel.find({ active: true }).lean();
      return items.map((c) => clean(c as Record<string, unknown>));
    });
  },

  async upsertContest(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `contest-${Date.now()}`;
    const doc = await ContestSessionModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('prepare:contests');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_CONTEST',
      targetType: 'prepare',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async registerContest(id: string, userId?: string) {
    const update: Record<string, unknown> = userId
      ? { $addToSet: { registeredUserIds: userId } }
      : { $inc: { participantsCount: 1 } };
    const filter: Record<string, unknown> = userId
      ? { id, registeredUserIds: { $ne: userId } }
      : { id };

    let doc = await ContestSessionModel.findOneAndUpdate(
      filter,
      userId ? { $addToSet: { registeredUserIds: userId }, $inc: { participantsCount: 1 } } : update,
      { new: true }
    ).lean();
    if (!doc && userId) {
      doc = await ContestSessionModel.findOne({ id }).lean();
      if (!doc) return null;
      return clean(doc as Record<string, unknown>);
    }
    ttlCache.invalidate('prepare:contests');
    if (!doc) return null;
    const cleaned = clean(doc as Record<string, unknown>);
    if (userId) {
      const safeTitle = String(cleaned.title || 'Contest').replace(/</g, '&lt;');
      const safeOrg = String(cleaned.organizer || 'JobzNext').replace(/</g, '&lt;');
      await notificationService.notifyUsers({
        userIds: [userId],
        eventKey: 'prepare.contest_registered',
        category: 'system',
        type: 'system',
        soundCue: 'success',
        title: `Registered: ${cleaned.title}`,
        body: `Your seat for ${cleaned.title} (${cleaned.dateLabel || 'Upcoming'}) is confirmed.`,
        link: '/prepare',
        email: (u) => ({
          subject: `Contest Registration Confirmed: ${cleaned.title}`,
          heading: `You're Registered for ${safeTitle}!`,
          bodyHtml: `<p>Hi <strong>${String(u.name || 'there').replace(/</g, '&lt;')}</strong>,</p><p>You are registered for <strong>${safeTitle}</strong> organized by ${safeOrg}.</p>`,
          ctaLabel: 'Open Prepare Hub',
          ctaUrl: appUrl('/prepare'),
        }),
      });
    }
    return cleaned;
  },
};

