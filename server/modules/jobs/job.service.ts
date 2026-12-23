import { detectSpamSignals } from '../../../src/utils/domainLogic';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { CompanyModel } from '../companies/company.model';
import { BlacklistModel } from '../support/support.model';
import { GovtNotificationModel, JobModel, WalkInEventModel } from './job.model';

function clean<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, ...rest } = doc;
  return rest;
}

export interface JobSearchQuery {
  q?: string;
  district?: string;
  state?: string;
  sector?: string;
  experience?: string;
  salaryMin?: number;
  jobType?: string;
  workMode?: string;
  qualification?: string;
  postedWithinDays?: number;
  walkInOnly?: boolean;
  womenFriendly?: boolean;
  wfhOnly?: boolean;
  fresherFriendly?: boolean;
  verifiedOnly?: boolean;
  govtOnly?: boolean;
  overseasOnly?: boolean;
  status?: string;
  employerUserId?: string;
  companyId?: string;
  ids?: string[];
  sort?: 'newest' | 'salary_desc' | 'relevant';
  page?: number;
  limit?: number;
}

export const jobService = {
  async searchJobs(params: JobSearchQuery) {
    const query: Record<string, unknown> = {};

    if (params.status && params.status !== 'all') {
      query.status = params.status;
    } else if (!params.status && !params.employerUserId && !params.companyId) {
      query.status = 'active';
    }

    if (params.employerUserId) query.employerUserId = params.employerUserId;
    if (params.companyId) query.companyId = params.companyId;
    if (params.ids && params.ids.length > 0) query.id = { $in: params.ids };
    if (params.district) query.district = params.district;
    if (params.state) query.state = params.state;
    if (params.sector) query.sector = params.sector;
    if (params.jobType) query.jobType = params.jobType;
    if (params.workMode) query.workMode = params.workMode;
    if (params.qualification) query.qualification = params.qualification;
    if (params.walkInOnly) query.isWalkIn = true;
    if (params.womenFriendly) query.womenFriendly = true;
    if (params.wfhOnly) query.workMode = 'remote';
    if (params.fresherFriendly) query.experienceMin = 0;
    if (params.verifiedOnly) query.companyVerified = true;
    if (params.govtOnly) query.isGovt = true;
    if (params.overseasOnly) query.isOverseas = true;

    if (params.experience === 'fresher') {
      query.experienceMin = 0;
    } else if (params.experience === '1-3') {
      query.experienceMax = { $gte: 1 };
      query.experienceMin = { $lte: 3 };
    } else if (params.experience === '3+') {
      query.experienceMax = { $gte: 3 };
    }

    if (params.salaryMin && params.salaryMin > 0) {
      query.salaryMax = { $gte: params.salaryMin };
    }

    if (params.postedWithinDays && params.postedWithinDays > 0) {
      const cutoff = new Date(Date.now() - params.postedWithinDays * 86400000).toISOString();
      query.postedAt = { $gte: cutoff };
    }

    if (params.q?.trim()) {
      const regex = { $regex: params.q.trim(), $options: 'i' };
      query.$or = [
        { title: regex },
        { companyName: regex },
        { district: regex },
        { description: regex },
        { skills: regex },
      ];
    }

    const sortSpec: Record<string, 1 | -1> =
      params.sort === 'salary_desc'
        ? { salaryMax: -1, postedAt: -1 }
        : { featured: -1, postedAt: -1 };

    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 12));

    const [items, total] = await Promise.all([
      JobModel.find(query)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      JobModel.countDocuments(query),
    ]);

    return {
      items: items.map((j) => clean(j as Record<string, unknown>)),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async getFacets() {
    const [sectorAgg, districtAgg] = await Promise.all([
      JobModel.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$sector', count: { $sum: 1 } } },
      ]),
      JobModel.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$district', count: { $sum: 1 } } },
      ]),
    ]);
    const sectorCounts: Record<string, number> = {};
    sectorAgg.forEach((s) => {
      if (s._id) sectorCounts[String(s._id)] = Number(s.count);
    });
    const districtCounts: Record<string, number> = {};
    districtAgg.forEach((d) => {
      if (d._id) districtCounts[String(d._id)] = Number(d.count);
    });
    return { sectorCounts, districtCounts };
  },

  async getById(id: string) {
    const job = await JobModel.findOneAndUpdate(
      { id },
      { $inc: { viewsCount: 1 } },
      { new: true }
    ).lean();
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    return clean(job as Record<string, unknown>);
  },

  async createJob(
    data: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const blacklistDocs = await BlacklistModel.find({ type: 'keyword' }).lean();
    const customKeywords = blacklistDocs.map((b) => String((b as Record<string, unknown>).value || ''));
    const spamSignals = detectSpamSignals(
      `${data.title || ''} ${data.description || ''}`,
      customKeywords
    );

    const company = data.companyId
      ? await CompanyModel.findOne({ id: data.companyId }).lean()
      : null;

    const id = `job-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const status =
      spamSignals.length > 0
        ? 'pending_review'
        : (data.status as string) || 'active';

    const created = await JobModel.create({
      ...data,
      id,
      companyName:
        (data.companyName as string) ||
        (company ? String((company as Record<string, unknown>).name) : 'Regional Employer'),
      companyVerified: company
        ? (company as Record<string, unknown>).verificationStatus === 'approved'
        : false,
      status,
      spamSignals,
      employerUserId: (data.employerUserId as string) || actor.id,
      postedAt: new Date().toISOString(),
    });

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'CREATE_JOB',
      targetType: 'job',
      targetId: id,
      target: String(data.title || id),
      afterSummary: `status=${status}, spam=${spamSignals.length}`,
    });

    return created.toJSON();
  },

  async updateJob(
    id: string,
    patch: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const safePatch = { ...patch };
    delete safePatch.id;
    const updated = await JobModel.findOneAndUpdate(
      { id },
      { $set: safePatch },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');

    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_JOB',
      targetType: 'job',
      targetId: id,
      target: String((updated as Record<string, unknown>).title || id),
      afterSummary: Object.keys(safePatch).join(', '),
    });

    return clean(updated as Record<string, unknown>);
  },

  async deleteJob(id: string, actor: { id: string; email: string; role: string }) {
    const deleted = await JobModel.findOneAndDelete({ id }).lean();
    if (!deleted) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'DELETE_JOB',
      targetType: 'job',
      targetId: id,
      target: String((deleted as Record<string, unknown>).title || id),
    });
    return { ok: true };
  },

  async listWalkIns() {
    const items = await WalkInEventModel.find({ active: true }).lean();
    return items.map((w) => clean(w as Record<string, unknown>));
  },

  async upsertWalkIn(data: Record<string, unknown>, actor: { id: string; email: string; role: string }) {
    const id = (data.id as string) || `walkin-${Date.now()}`;
    const doc = await WalkInEventModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_WALKIN',
      targetType: 'walkin',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteWalkIn(id: string) {
    await WalkInEventModel.findOneAndDelete({ id });
    return { ok: true };
  },

  async listGovtNotifications() {
    const items = await GovtNotificationModel.find({ active: true }).lean();
    return items.map((g) => clean(g as Record<string, unknown>));
  },

  async upsertGovtNotification(
    data: Record<string, unknown>,
    actor: { id: string; email: string; role: string }
  ) {
    const id = (data.id as string) || `govt-${Date.now()}`;
    const doc = await GovtNotificationModel.findOneAndUpdate(
      { id },
      { $set: { ...data, id } },
      { new: true, upsert: true }
    ).lean();
    eventBus.emitAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'UPSERT_GOVT_NOTIFICATION',
      targetType: 'govt',
      targetId: id,
      target: String(data.title || id),
    });
    return clean(doc as Record<string, unknown>);
  },

  async deleteGovtNotification(id: string) {
    await GovtNotificationModel.findOneAndDelete({ id });
    return { ok: true };
  },
};

