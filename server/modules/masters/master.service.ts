import { ttlCache } from '../../core/cache';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { MasterItemModel } from './master.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const masterService = {
  async listAll(includeInactive = false) {
    return ttlCache.getOrSet(`masters:all:${includeInactive ? '1' : '0'}`, 300_000, async () => {
      const query = includeInactive ? {} : { active: true };
      const docs = await MasterItemModel.find(query).sort({ order: 1, nameEn: 1 }).lean();
      const items = docs.map((d) => clean(d as Record<string, unknown>));

      return {
        districts: items.filter((i) => i.type === 'district'),
        sectors: items.filter((i) => i.type === 'sector'),
        skills: items.filter((i) => i.type === 'skill'),
        qualifications: items.filter((i) => i.type === 'qualification'),
        plans: items.filter((i) => i.type === 'plan'),
      };
    });
  },

  async createItem(
    data: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const id = (data.id as string) || `mst-${data.type}-${Date.now()}`;
    const created = await MasterItemModel.create({ ...data, id });
    ttlCache.invalidate('masters:');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'CREATE_MASTER_ITEM',
      targetType: 'master',
      targetId: id,
      target: `${data.type}: ${data.nameEn}`,
    });
    return created.toJSON();
  },

  async updateItem(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const safePatch = { ...patch };
    delete safePatch.id;
    const updated = await MasterItemModel.findOneAndUpdate(
      { id },
      { $set: safePatch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Master item not found', 404, 'MASTER_NOT_FOUND');
    ttlCache.invalidate('masters:');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_MASTER_ITEM',
      targetType: 'master',
      targetId: id,
      target: String((updated as Record<string, unknown>).nameEn || id),
      afterSummary: Object.keys(safePatch).join(', '),
    });
    return clean(updated as Record<string, unknown>);
  },

  async deleteItem(id: string, actor: { id: string; email: string; role: string }) {
    const deleted = await MasterItemModel.findOneAndDelete({ id }).lean();
    if (!deleted) throw new AppError('Master item not found', 404, 'MASTER_NOT_FOUND');
    ttlCache.invalidate('masters:');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'DELETE_MASTER_ITEM',
      targetType: 'master',
      targetId: id,
      target: String((deleted as Record<string, unknown>).nameEn || id),
    });
    return { ok: true };
  },
};

