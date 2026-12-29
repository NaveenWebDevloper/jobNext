import { ttlCache } from '../../core/cache';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { appUrl, emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { BlacklistModel, SupportTicketModel } from './support.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const supportService = {
  async listTickets(params?: { category?: string; status?: string; priority?: string }) {
    const query: Record<string, unknown> = {};
    if (params?.category && params.category !== 'all') query.category = params.category;
    if (params?.status && params.status !== 'all') query.status = params.status;
    if (params?.priority && params.priority !== 'all') query.priority = params.priority;

    const items = await SupportTicketModel.find(query).sort({ createdAt: -1 }).limit(200).lean();
    return items.map((t) => clean(t as Record<string, unknown>));
  },

  async createTicket(data: Record<string, unknown>) {
    const now = new Date().toISOString();
    const id = `tkt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const priority =
      (data.priority as string) || (data.category === 'fraud_report' ? 'high' : 'medium');
    const subject = String(data.subject || 'Support Request');
    const category = String(data.category || 'support');
    const description = String(data.description || '');
    const reporterEmail = String(data.reporterEmail || data.email || data.contactEmail || '').trim();
    const userId = data.userId ? String(data.userId) : undefined;

    const created = await SupportTicketModel.create({
      id,
      userId,
      category,
      subject,
      description,
      contactEmail: reporterEmail || undefined,
      jobId: data.jobId ? String(data.jobId) : undefined,
      companyId: data.companyId ? String(data.companyId) : undefined,
      status: 'open',
      priority,
      createdAt: now,
      updatedAt: now,
    });

    if (userId) {
      await notificationService.notifyUsers({
        userIds: [userId],
        eventKey: 'support.ticket_ack',
        category: 'system',
        type: 'system',
        soundCue: 'success',
        title: `Ticket Received (#${id})`,
        body: `We received your ${category.replace('_', ' ')}: "${subject}".`,
        link: '/help',
        email: emailTemplates.supportTicketAck(id, subject, category),
      });
    } else if (reporterEmail) {
      await notificationService.sendAdhocEmail(
        reporterEmail,
        'support.ticket_ack',
        emailTemplates.supportTicketAck(id, subject, category)
      );
    }

    const adminIds = await notificationService.getAdminRecipientIds(['support_agent', 'moderator']);
    if (adminIds.length > 0) {
      const isUrgent = category === 'fraud_report' || category === 'grievance' || priority === 'high' || priority === 'urgent';
      await notificationService.notifyUsers({
        userIds: adminIds,
        eventKey: 'admin.support_ticket_created',
        category: 'system',
        type: 'system',
        priority: isUrgent ? 'high' : 'normal',
        soundCue: isUrgent ? 'alert' : 'default',
        title: `New ${category.replace('_', ' ')}: ${subject}`,
        body: `Ticket #${id} (${priority} priority) submitted.`,
        link: '/admin/support',
        email: isUrgent
          ? {
              subject: `[${priority.toUpperCase()}] New ${category}: ${subject} (#${id})`,
              heading: 'New Support / Fraud Ticket Requires Attention',
              bodyHtml: `<p><strong>Ticket ID:</strong> ${escapeHtml(id)}<br/><strong>Category:</strong> ${escapeHtml(category)}<br/><strong>Priority:</strong> ${escapeHtml(priority)}</p><p>${escapeHtml(description)}</p>`,
              ctaLabel: 'Open Support Console',
              ctaUrl: appUrl('/admin/support'),
            }
          : undefined,
      });
    }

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

    const u = updated as Record<string, unknown>;
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_SUPPORT_TICKET',
      targetType: 'support',
      targetId: id,
      target: String(u.subject || id),
      afterSummary: `status=${u.status}`,
    });

    const ticketStatus = String(u.status || 'updated');
    const ticketSubject = String(u.subject || 'Support Request');
    const notes = u.resolutionNotes ? String(u.resolutionNotes) : undefined;
    if (u.userId) {
      await notificationService.notifyUsers({
        userIds: [String(u.userId)],
        eventKey: 'support.ticket_reply',
        category: 'system',
        type: 'system',
        soundCue: 'success',
        title: `Ticket #${id} Updated (${ticketStatus})`,
        body: notes || `Your support ticket "${ticketSubject}" is now ${ticketStatus}.`,
        link: '/help',
        email: emailTemplates.supportTicketReply(id, ticketSubject, ticketStatus, notes),
      });
    } else {
      const contactEmail = String(u.reporterEmail || u.email || '').trim();
      if (contactEmail) {
        await notificationService.sendAdhocEmail(
          contactEmail,
          'support.ticket_reply',
          emailTemplates.supportTicketReply(id, ticketSubject, ticketStatus, notes)
        );
      }
    }

    return clean(u);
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

    const u = updated as Record<string, unknown>;
    if (!isInternal) {
      const ticketSubject = String(u.subject || 'Support Request');
      const ticketStatus = String(u.status || 'in_progress');
      if (u.userId) {
        await notificationService.notifyUsers({
          userIds: [String(u.userId)],
          eventKey: 'support.ticket_reply',
          category: 'system',
          type: 'system',
          priority: 'high',
          soundCue: 'success',
          title: `New Reply on Ticket #${id}`,
          body: body.slice(0, 140),
          link: '/help',
          email: emailTemplates.supportTicketReply(id, ticketSubject, ticketStatus, body),
        });
      } else {
        const contactEmail = String(u.reporterEmail || u.email || '').trim();
        if (contactEmail) {
          await notificationService.sendAdhocEmail(
            contactEmail,
            'support.ticket_reply',
            emailTemplates.supportTicketReply(id, ticketSubject, ticketStatus, body)
          );
        }
      }
    }

    return clean(u);
  },

  async listBlacklist() {
    const items = await BlacklistModel.find().sort({ createdAt: -1 }).limit(500).lean();
    return items.map((b) => clean(b as Record<string, unknown>));
  },

  async addBlacklist(
    data: { type: 'keyword' | 'domain' | 'phone' | 'gstin'; value: string; reason?: string; isRegex?: boolean },
    actor: { id: string; email: string; role: string }
  ) {
    const value = String(data?.value || '').trim();
    if (!value) {
      throw new AppError('Blacklist value is required', 400, 'VALIDATION_ERROR');
    }
    if (data?.isRegex) {
      try {
        new RegExp(value);
      } catch {
        throw new AppError('Invalid regular expression pattern', 400, 'INVALID_REGEX');
      }
    }
    const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const created = await BlacklistModel.create({
      type: data.type || 'keyword',
      value,
      reason: data.reason,
      isRegex: Boolean(data.isRegex),
      id,
      createdAt: new Date().toISOString(),
    });
    ttlCache.invalidate('blacklist:');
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
