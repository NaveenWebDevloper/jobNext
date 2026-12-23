import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { CompanyModel } from './company.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export const companyService = {
  async listCompanies(params?: {
    q?: string;
    sector?: string;
    state?: string;
    verificationStatus?: string;
  }) {
    const query: Record<string, unknown> = {};
    if (params?.sector) query.sector = params.sector;
    if (params?.state) query.state = params.state;
    if (params?.verificationStatus && params.verificationStatus !== 'all') {
      query.verificationStatus = params.verificationStatus;
    }
    if (params?.q) {
      query.$or = [
        { name: { $regex: params.q, $options: 'i' } },
        { district: { $regex: params.q, $options: 'i' } },
        { gstin: { $regex: params.q, $options: 'i' } },
      ];
    }
    const items = await CompanyModel.find(query).sort({ name: 1 }).lean();
    return items.map((c) => clean(c as Record<string, unknown>));
  },

  async getById(id: string) {
    const doc = await CompanyModel.findOne({ id }).lean();
    if (!doc) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    return clean(doc as Record<string, unknown>);
  },

  async updateCompany(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const safePatch = { ...patch };
    delete safePatch.id;
    const updated = await CompanyModel.findOneAndUpdate(
      { id },
      { $set: safePatch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_COMPANY',
      targetType: 'company',
      targetId: id,
      target: String((updated as Record<string, unknown>).name || id),
      afterSummary: Object.keys(safePatch).join(', '),
    });

    return clean(updated as Record<string, unknown>);
  },

  async verifyCompany(
    id: string,
    status: 'pending' | 'approved' | 'needs_info' | 'rejected',
    notes: string | undefined,
    actor: { id: string; email: string; role: string }
  ) {
    const before = await this.getById(id);
    const updated = await CompanyModel.findOneAndUpdate(
      { id },
      { $set: { verificationStatus: status, verificationNotes: notes } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'VERIFY_COMPANY',
      targetType: 'company',
      targetId: id,
      target: String(before.name),
      beforeSummary: String(before.verificationStatus),
      afterSummary: `${status}${notes ? ` (${notes})` : ''}`,
    });

    return clean(updated as Record<string, unknown>);
  },
};

