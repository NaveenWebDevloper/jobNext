import { eventBus } from '../../core/events';
import { ContestSessionModel, QuizTopicModel } from './prepare.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const prepareService = {
  async listQuizzes() {
    const items = await QuizTopicModel.find({ active: true }).lean();
    return items.map((q) => clean(q as Record<string, unknown>));
  },

  async upsertQuiz(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `quiz-${Date.now()}`;
    const doc = await QuizTopicModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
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
    return { ok: true };
  },

  async listContests() {
    const items = await ContestSessionModel.find({ active: true }).lean();
    return items.map((c) => clean(c as Record<string, unknown>));
  },

  async upsertContest(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `contest-${Date.now()}`;
    const doc = await ContestSessionModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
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

  async registerContest(id: string) {
    const doc = await ContestSessionModel.findOneAndUpdate(
      { id },
      { $inc: { participantsCount: 1 }, $set: { registered: true } },
      { new: true }
    ).lean();
    return doc ? clean(doc as Record<string, unknown>) : null;
  },
};

