import { ttlCache } from '../../core/cache';
import { eventBus, type AuditEventPayload } from '../../core/events';
import { AuditLogModel, PlatformSettingsModel } from './audit.model';

export const auditService = {
  async log(payload: AuditEventPayload) {
    const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return AuditLogModel.create({
      id,
      actorId: payload.actorId,
      actorEmail: payload.actorEmail,
      actorRole: payload.actorRole,
      action: payload.action,
      targetType: payload.targetType || 'system',
      targetId: payload.targetId,
      target: payload.target,
      beforeSummary: payload.beforeSummary,
      afterSummary: payload.afterSummary,
      before: payload.before,
      after: payload.after,
      ip: payload.ip,
      at: new Date().toISOString(),
    });
  },

  async listLogs(params: {
    actorEmail?: string;
    action?: string;
    targetType?: string;
    page?: number;
    limit?: number;
  }) {
    const query: Record<string, unknown> = {};
    if (params.actorEmail) {
      const escaped = params.actorEmail.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.actorEmail = { $regex: escaped, $options: 'i' };
    }
    if (params.action) {
      const escaped = params.action.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.action = { $regex: escaped, $options: 'i' };
    }
    if (params.targetType && params.targetType !== 'all') {
      query.targetType = params.targetType;
    }

    const page = Math.max(1, params.page || 1);
    const limit = Math.min(200, Math.max(1, params.limit || 50));
    const [items, total] = await Promise.all([
      AuditLogModel.find(query)
        .sort({ at: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLogModel.countDocuments(query),
    ]);

    return {
      items: items.map(({ _id, __v, ...rest }) => rest),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async getSettings() {
    return ttlCache.getOrSet('audit:settings', 60_000, async () => {
      let doc = await PlatformSettingsModel.findOne({ id: 'singleton' }).lean();
      if (!doc) {
        doc = (await PlatformSettingsModel.create({ id: 'singleton' })).toObject();
      }
      const { _id, __v, ...rest } = doc as Record<string, unknown>;
      const existingFlags = (rest.featureFlags as Record<string, unknown>) || {};
      rest.featureFlags = {
        ...existingFlags,
        paidPlans: existingFlags.paidPlans === true,
      };
      return rest;
    });
  },

  async isPaidPlansEnabled(): Promise<boolean> {
    try {
      const settings = await this.getSettings();
      const flags = (settings.featureFlags as Record<string, unknown>) || {};
      return flags.paidPlans === true;
    } catch {
      return false;
    }
  },

  async updateSettings(patch: Record<string, unknown>, actor: { email: string; role: string; id?: string }) {
    const before = await this.getSettings();
    const updated = await PlatformSettingsModel.findOneAndUpdate(
      { id: 'singleton' },
      { $set: patch },
      { new: true, upsert: true }
    ).lean();
    ttlCache.invalidate('audit:settings');
    const { _id, __v, ...after } = updated as Record<string, unknown>;
    await this.log({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_PLATFORM_SETTINGS',
      targetType: 'settings',
      targetId: 'singleton',
      target: 'Platform Settings',
      beforeSummary: Object.keys(patch).join(', '),
      afterSummary: 'Updated configuration',
      before,
      after,
    });
    return after;
  },
};

// Subscribe to domain audit events
eventBus.onAudit((payload) => {
  auditService.log(payload).catch((err) => {
    console.error('[AuditEventBus Error]', err);
  });
});

