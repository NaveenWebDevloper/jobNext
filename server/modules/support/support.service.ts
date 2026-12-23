import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { BlacklistModel, SupportTicketModel } from './support.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const supportService = {
  async listTickets(params?: { category?: string; status?: string; priority?: string }) {
    const query: Record<string, unknown> = {};
    if (params?.category && params.category !== 'all') query.category = params.category;
    if (params?.status && params.status !== 'all') query.status = params.status;
    if (params?.priority && params.priority !== 'all') query.priority = params.priority;

    const items = await SupportTicketModel.find(query).sort({ createdAt: -1 }).lean();
    return items.map((t) => clean(t as Record<string, unknown>));
  },

  async createTicket(data: Record<string, unknown>) {
    const now = new Date().toISOString();
    const id = `tkt-${Date.now()}`;
    const created = await SupportTicketModel.create({
      ...data,
      id,
      status: 'open',
      priority: (data.priority as string) || (data.category === 'fraud_report' ? 'high' : 'medium'),
      createdAt: now,
      updatedAt: now,
    });
    return created.toJSON();
  },

  async updateTicket(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const safePatch: Record<string, unknown> = { ...patch, updatedAt: new Date().toISOString() };
    delete safePatch.id;
    const updated = await SupportTicketModel.findOneAndUpdate(
      { id },
      { $set: safePatch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_SUPPORT_TICKET',
      targetType: 'support',
      targetId: id,
      target: String((updated as Record<string, unknown>).subject || id),
      afterSummary: `status=${(updated as Record<string, unknown>).status}`,
    });

    return clean(updated as Record<string, unknown>);
  },

  async addReply(
    id: string,
    body: string,
    isInternal: boolean,
    actor: { id: string; email: string; role: string }
  ) {
    const reply = {
      id: `rep-${Date.now()}`,
      authorEmail: actor.email,
      authorRole: actor.role,
      body,
      isInternal,
      at: new Date().toISOString(),
    };
    const updated = await SupportTicketModel.findOneAndUpdate(
      { id },
      { $push: { replies: reply }, $set: { updatedAt: new Date().toISOString() } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
    return clean(updated as Record<string, unknown>);
  },

  async listBlacklist() {
    const items = await BlacklistModel.find().sort({ createdAt: -1 }).lean();
    return items.map((b) => clean(b as Record<string, unknown>));
  },

  async addBlacklist(
    data: { type: 'keyword' | 'domain' | 'phone' | 'gstin'; value: string; reason?: string; isRegex?: boolean },
    actor: { id: string; email: string; role: string }
  ) {
    const id = `blk-${Date.now()}`;
    const created = await BlacklistModel.create({
      ...data,
      id,
      value: data.value.trim(),
      createdAt: new Date().toISOString(),
    });
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'ADD_BLACKLIST',
      targetType: 'blacklist',
      targetId: id,
      target: `${data.type}: ${data.value}`,
    });
    return created.toJSON();
  },

  async removeBlacklist(id: string, actor: { id: string; email: string; role: string }) {
    const deleted = await BlacklistModel.findOneAndDelete({ id }).lean();
    if (deleted) {
      eventBus.emitAudit({
        actorId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'REMOVE_BLACKLIST',
        targetType: 'blacklist',
        targetId: id,
        target: String((deleted as Record<string, unknown>).value || id),
      });
    }
    return { ok: true };
  },
};
