import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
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
    return items.map((t) => clean(t as Record<string, unknown>));
  },

  async sendMessage(threadId: string, senderId: string, senderRole: string, text: string) {
    const now = new Date().toISOString();
    const msg = {
      id: `msg-${Date.now()}`,
      senderId,
      senderRole,
      text,
      sentAt: now,
    };
    const updated = await MessageThreadModel.findOneAndUpdate(
      { id: threadId },
      { $push: { messages: msg }, $set: { lastMessageAt: now } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Thread not found', 404, 'THREAD_NOT_FOUND');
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

